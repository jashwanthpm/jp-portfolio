/* The video call: one direct connection to each other person. The room server only passes the introductions. */
export class Call {
  constructor({ send, onchange }) { this.send = send; this.changed = onchange; this.peers = new Map(); this.local = { audio: null, video: null }; this.ice = []; this.side = 'user'; }

  /* Camera and microphone. Each can be missing or refused without stopping the other. */
  async open(want = { audio: true, video: true }) {
    const video = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 }, facingMode: this.side }, audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    const get = c => navigator.mediaDevices.getUserMedia(c);
    if (!navigator.mediaDevices) return 'This browser can’t use your camera here. Open the link in Chrome or Safari.';
    let tracks = [], bad = null;
    try { tracks = (await get({ audio: want.audio && audio, video: want.video && video })).getTracks(); }
    catch (e) { bad = e; if (want.audio && want.video) for (const c of [{ audio }, { video }]) try { tracks.push(...(await get(c)).getTracks()); } catch (e2) { bad = e2; } }
    for (const t of tracks) { t.onended = () => { if (this.local[t.kind] === t) this.set(t.kind, null); }; this.set(t.kind, t); }
    const miss = ['audio', 'video'].filter(k => want[k] && !this.local[k]); if (!miss.length) return '';
    const what = miss.length === 2 ? 'camera and microphone' : miss[0] === 'audio' ? 'microphone' : 'camera';
    return bad?.name === 'NotAllowedError' ? `Your ${what} ${miss.length === 2 ? 'are' : 'is'} blocked. Allow it from the icon beside the web address, then turn it on here.`
      : bad?.name === 'NotReadableError' ? `Another app is using your ${what}. Close it, then turn it on here.` : `No ${what} found. You can still play and see everyone else.`;
  }
  set(kind, track) {
    const old = this.local[kind]; this.local[kind] = track; if (old && old !== track) { old.onended = null; old.stop(); }
    for (const p of this.peers.values()) p.out[kind]?.replaceTrack(track).catch(() => {});
    this.changed();
  }
  async toggle(kind) { if (this.local[kind]) { this.set(kind, null); return ''; } return this.open({ audio: kind === 'audio', video: kind === 'video' }); }
  async flip() { this.side = this.side === 'user' ? 'environment' : 'user'; this.set('video', null); return this.open({ audio: false, video: true }); }

  /* Match connections to who is in the room. A new sid means that person reloaded, so start again with them. */
  sync(me, people) {
    this.me = me;
    for (const [id, p] of this.peers) { const q = people.find(x => x.id === id); if (!q || (q.sid && q.sid !== p.sid)) this.drop(id); }
    for (const q of people) if (q.id !== me && q.sid && !this.peers.has(q.id)) this.add(q.id, q.sid);
  }
  add(id, sid) {
    const pc = new RTCPeerConnection({ iceServers: this.ice, bundlePolicy: 'max-bundle' }), lead = this.me > id;
    const p = { id, sid, pc, lead, out: {}, stream: new MediaStream(), wait: [], state: 'new', chain: Promise.resolve() }; this.peers.set(id, p);
    pc.onicecandidate = e => { if (e.candidate) this.send({ t: 'signal', to: id, data: { ice: e.candidate } }); };
    pc.ontrack = e => { p.stream.addTrack(e.track); this.changed(); };
    pc.onconnectionstatechange = () => {
      p.state = pc.connectionState; clearTimeout(p.timer);
      if (p.state === 'failed') this.restart(p); else if (p.state === 'disconnected') p.timer = setTimeout(() => this.restart(p), 3000);
      else if (p.state === 'connected') this.limit(p); this.changed();
    };
    if (lead) { // one side always makes the offers, so they never collide
      for (const k of ['audio', 'video']) p.out[k] = pc.addTransceiver(this.local[k] || k, { direction: 'sendrecv' }).sender;
      this.offer(p);
    }
    return p;
  }
  offer(p, iceRestart = false) { p.chain = p.chain.then(async () => { if (p.pc.signalingState !== 'stable') return; await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart })); this.send({ t: 'signal', to: p.id, data: { sdp: p.pc.localDescription } }); }).catch(e => console.warn('offer', e)); }
  restart(p) { if (this.peers.get(p.id) !== p || p.pc.connectionState === 'connected') return; if (!p.lead) return this.send({ t: 'signal', to: p.id, data: { again: true } });
    if (p.pc.signalingState === 'have-local-offer') p.chain = p.chain.then(() => p.pc.setLocalDescription({ type: 'rollback' })).catch(() => {});
    this.offer(p, true); clearTimeout(p.timer); p.timer = setTimeout(() => this.restart(p), 8000); }
  /* After our own link to the room comes back, anything said meanwhile was lost. */
  recheck() { for (const p of this.peers.values()) if (p.pc.connectionState !== 'connected') this.restart(p); }
  signal({ from, sid, data }) {
    let p = this.peers.get(from); if (p && p.sid !== sid) { this.drop(from); p = null; } p ||= this.add(from, sid);
    p.chain = p.chain.then(async () => {
      const { pc } = p;
      if (data.again) return void this.restart(p);
      if (data.sdp) {
        if (data.sdp.type === 'answer' && pc.signalingState !== 'have-local-offer') return;
        await pc.setRemoteDescription(data.sdp);
        if (data.sdp.type === 'offer') {
          for (const t of pc.getTransceivers()) { const k = t.receiver.track.kind; t.direction = 'sendrecv'; p.out[k] = t.sender; await t.sender.replaceTrack(this.local[k]); }
          await pc.setLocalDescription(await pc.createAnswer()); this.send({ t: 'signal', to: from, data: { sdp: pc.localDescription } });
        }
        for (const c of p.wait.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      } else if (data.ice) { if (pc.remoteDescription) await pc.addIceCandidate(data.ice).catch(() => {}); else p.wait.push(data.ice); }
    }).catch(e => console.warn('signal', e));
  }
  limit(p) { const s = p.out.video; if (!s) return; const q = s.getParameters(); if (!q.encodings?.length) return; q.encodings[0].maxBitrate = this.peers.size > 1 ? 600e3 : 1200e3; s.setParameters(q).catch(() => {}); }
  drop(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); clearTimeout(p.timer); p.pc.onconnectionstatechange = null; p.pc.close(); this.changed(); }
  close() { for (const id of [...this.peers.keys()]) this.drop(id); for (const k of ['audio', 'video']) this.set(k, null); }
}
