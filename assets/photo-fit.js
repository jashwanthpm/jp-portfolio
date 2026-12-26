/* Gap-free photo layout, shared by the Portfolio page and the resize screen in the site editor.
   Photos are grouped into bands. A band is a few side-by-side columns, each holding one or more stacked photos.
   Column widths are solved so every column in a band ends at exactly the same height, so there is never a hole.
   A resized photo keeps the width it was given; the photos around it adapt. */
(function(root){
 'use strict';
 var MAXCROP=.15,ln=Math.log,sq=function(x){return x*x},clamp=function(v,a,b){return Math.max(a,Math.min(b,v))},MEMO={};
 /* every way to split k photos into consecutive columns of at most 5 */
 function splits(k,maxCols){var key=k+'/'+maxCols;if(MEMO[key])return MEMO[key];var out=[];
  (function go(left,cur){if(!left){out.push(cur);return}if(cur.length>=maxCols)return;for(var s=1;s<=Math.min(5,left);s++)go(left-s,cur.concat(s))})(k,[]);
  return MEMO[key]=out}
 /* saved width for a photo, as a share of the page width (0.33 = a third), or null when it was never resized */
 function share(c,src){var w=(c.pfW||{})[src];if(w>0)return clamp(w/100,.15,1);var old=Math.round(+(c.pfSize||{})[src]);return old>=3?1:old===2?2/3:null}
 /* the same photo on a phone: small choices stay modest, big ones grow to fill the screen */
 function phone(s,desk,cols){var base=1/cols;if(s==null||cols<2)return s==null?null:1;var b=1/desk;if(s<=b)return clamp(base*s/b,.3,base);return base+(1-base)*clamp((s-b)/(.62-b),0,1)}
 /* photos:[{r:width/height, w:share|null, lead:true while it is being resized, so its neighbours give way}]  o:{width,gap,cols,desk,phone} */
 function layout(photos,o){
  var N=photos.length,W=Math.max(1,o.width),g=Math.max(0,o.gap||0),n=Math.max(1,o.cols||3),maxCols=n+2,K=Math.min(n===1?1:Math.max(8,n*2+1),10);
  if(!N)return{bands:[],height:0};
  var P=photos.map(function(p){var r=clamp(p.r||.8,.2,5),s=o.phone?phone(p.w,o.desk||3,n):p.w;
   return{r:r,pin:s!=null,f:p.lead?9000:220,t:s!=null?s:clamp(Math.pow(r/.8,.35)/n,.12,1)}});
  if(n===1)return finish(P.map(function(p,i){return{a:i,k:[1],w:[W],h:W/p.r}}));
  var best=[0],from=[null];
  for(var j=1;j<=N;j++){best[j]=Infinity;
   for(var k=1;k<=Math.min(K,j);k++){var a=j-k;if(best[a]===Infinity)continue;var b=band(a,k,best[j]-best[a]);if(b&&best[a]+b.c<best[j]){best[j]=best[a]+b.c;from[j]=b}}}
  var out=[];for(var e=N;e>0;e=from[e].a)out.unshift(from[e]);return finish(out);

  function band(a,k,limit){var list=splits(k,maxCols),win=null,top=limit;
   for(var q=0;q<list.length;q++){var S=list[q],C=S.length,A=[],G=[],avail=W-(C-1)*g,x=a,sa=0,sg=0,pins=[];
    if(avail<=0)continue;
    for(var c=0;c<C;c++){var inv=0;for(var m=0;m<S[c];m++,x++){inv+=1/P[x].r;if(P[x].pin)pins.push([c,x])}A[c]=inv;G[c]=(S[c]-1)*g;sa+=1/inv;sg+=G[c]/inv}
    var h=(avail+sg)/sa,w=A.map(function(v,i){return(h-G[i])/v});
    if(Math.min.apply(0,w)<=8)continue;
    test(w,h,0,0);
    /* let a resized photo take exactly its width and trim its neighbours by a few percent at most */
    for(var z=0;z<pins.length;z++){var pc=pins[z][0],want=Math.min(P[pins[z][1]].t*W,avail);if(C===1||Math.abs(want-w[pc])<.5)continue;
     for(var s=1;s<=5;s++){var wp=w[pc]+(want-w[pc])*s/5,hp=wp*A[pc]+G[pc],rest=avail-wp,ra=sa-1/A[pc],rg=sg-G[pc]/A[pc];if(rest<=8)break;
      var h2=(rest+rg)/ra,crop=Math.abs(ln(hp/h2));if(!(crop<=MAXCROP))break;
      var w2=A.map(function(v,i){return i===pc?wp:(h2-G[i])/v});if(Math.min.apply(0,w2)<=8)break;test(w2,hp,crop,k-S[pc])}}
   }
   return win;
   function test(w,h,crop,cut){var cost=cut*9*crop*crop,x=a;
    for(var c=0;c<w.length;c++)for(var m=0;m<S[c];m++,x++){var p=P[x],d=sq(ln(w[c]/W/p.t));cost+=p.pin?p.f*d:d*(w[c]/W<p.t?1.5:1);if(cost>=top)return}
    top=cost;win={a:a,k:S,w:w.slice(),h:h,c:cost}}
  }
  function finish(bands){var y=0,boxes=[];
   var res=bands.map(function(b,bi){var x=0,i=b.a,cols=b.k.map(function(cnt,c){var need=0,j,gaps=(cnt-1)*g,list=[];for(j=0;j<cnt;j++)need+=1/P[i+j].r;
     var yy=y;for(j=0;j<cnt;j++,i++){var h=(b.h-gaps)*(1/P[i].r)/need;list.push({i:i,h:h});boxes[i]={x:x,y:yy,w:b.w[c],h:h,band:bi};yy+=h+g}
     x+=b.w[c]+g;return{w:b.w[c],items:list}});
    y+=b.h+g;return{h:b.h,cols:cols}});
   return{bands:res,boxes:boxes,height:Math.max(0,y-g)}}
 }
 root.JPFit={layout:layout,share:share};
})(typeof window!=='undefined'?window:globalThis);
