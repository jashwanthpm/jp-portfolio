"""Light copies of gallery videos, made by GitHub after each publish.
A finished reel can be 30 Mbps, far too heavy for a phone. For each video in a published gallery this makes:
  v     1080p, about 4 Mbps at most, ready to start at once
  clip  8 silent seconds, small, for the moving tile in the gallery
The original in Google Drive is never changed."""
import json, os, re, subprocess, sys, tempfile, urllib.request

HOST = "https://video.sakkhi.co.in"
PART = 60 * 1024 * 1024
UA = {"User-Agent": "jp-gallery-videos"}


def call(url, method="GET", data=None, headers=None):
    req = urllib.request.Request(url, data=data, method=method, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(r.read())


def used(content):
    live = set()
    for c in content.get("clients", []):
        live.update(p for p in c.get("photos") or [] if isinstance(p, str))
        for s in c.get("sets") or []:
            live.update(s.get("photos") or [])
    rest = json.dumps({k: v for k, v in content.items() if k not in ("clients", "videos", "hi", "names", "dims", "focus", "driveOriginals")})
    return {i for src, i in (content.get("videos") or {}).items() if (src in live or src in rest) and re.fullmatch(r"[\w-]{20,80}", i)}


def fetch(vid, path):
    url = f"https://drive.usercontent.google.com/download?id={vid}&export=download&confirm=t"
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        if "text/html" in (r.headers.get("Content-Type") or ""):
            raise RuntimeError("Google Drive did not send the video. Check that its sharing is 'Anyone with the link'.")
        with open(path, "wb") as f:
            while chunk := r.read(1 << 20):
                f.write(chunk)


def length(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def fit(short):
    return f"scale='if(gt(iw,ih),-2,min({short},iw))':'if(gt(iw,ih),min({short},ih),-2)':flags=lanczos,format=yuv420p"


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)], check=True)


def make_video(src, out):
    ffmpeg("-i", src, "-map", "0:v:0", "-map", "0:a:0?", "-vf", fit(1080), "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-crf", 21,
           "-maxrate", "4200k", "-bufsize", "6000k", "-force_key_frames", "expr:gte(t,n_forced*2)", "-c:a", "aac", "-b:a", "160k", "-ac", 2, "-movflags", "+faststart", out)


def make_clip(src, out):
    d = length(src)
    ffmpeg("-ss", round(min(3, d * 0.1), 2) if d > 9 else 0, "-i", src, "-t", 8, "-map", "0:v:0", "-an", "-vf", "fps=24," + fit(540), "-c:v", "libx264", "-preset", "slow",
           "-profile:v", "high", "-crf", 28, "-maxrate", "850k", "-bufsize", "1200k", "-movflags", "+faststart", out)


def token():
    r = call(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=jp-video", headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    return {"Authorization": "Bearer " + r["value"]}


def send(vid, kind, path):
    base = f"{HOST}/up/{vid}/{kind}"
    up = call(base, "POST", b"", token())["upload"]
    parts = []
    with open(path, "rb") as f:
        while chunk := f.read(PART):
            parts.append(call(f"{base}?upload={up}&part={len(parts) + 1}", "PUT", chunk, {**token(), "Content-Type": "application/octet-stream"}))
    print("  sent", kind, round(call(f"{base}?upload={up}", "POST", json.dumps(parts).encode(), {**token(), "Content-Type": "application/json"})["size"] / 1e6, 1), "MB")


def main():
    failed = 0
    for vid in sorted(used(json.load(open("content.json")))):
        try:
            have = call(f"{HOST}/status/{vid}")
            if have["video"] and have["clip"]:
                print(vid, "ready"); continue
            if not subprocess.run(["which", "ffmpeg"], capture_output=True).stdout:
                subprocess.run("sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg", shell=True, check=True)
            with tempfile.TemporaryDirectory() as t:
                src = f"{t}/src"
                fetch(vid, src); print(vid, round(os.path.getsize(src) / 1e6, 1), "MB,", round(length(src), 1), "s", flush=True)
                if not have["clip"]:
                    make_clip(src, f"{t}/clip.mp4"); send(vid, "clip", f"{t}/clip.mp4")
                if not have["video"]:
                    make_video(src, f"{t}/v.mp4"); send(vid, "v", f"{t}/v.mp4")
        except Exception as e:
            failed += 1; print(vid, "FAILED:", getattr(e, "stderr", None) or e, flush=True)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
