class Sim{
  constructor(specs,seed){this.rnd=rng(seed);this.time=0;this.limit=2000;this.lastHit=0;this.lastGiven=false;this.bullets=[];this.fx=[];
    this.bots=specs.map((s,i)=>{let x,y,n=0;do{x=60+this.rnd()*(W-120);y=60+this.rnd()*(H-120)}while(n++<30&&this._near(specs,x,y));
      const h=this.rnd()*PI2;const b={id:i,name:s.name,col:s.col,ai:s.ai,x,y,v:0,head:h,gun:h,radar:h,prevRadar:h,heat:3,e:100,alive:true,tgt:null,dealt:0,taken:0,aimSum:0,aimN:0,hitWall:false,dist:0,died:0,rcmd:undefined,seen:{},fired:null,hitBy:null,myHit:null,hurtAt:-9,carry:0,scans:0,sc:{bullet:0,bulletBonus:0,survival:0,last:0,ram:0,ramBonus:0},dmgTo:{},shots:0,hits:0,miss:0,kills:0,walls:0};(this._placed||(this._placed=[])).push(b);return b})}
  _near(_,x,y){return(this._placed||[]).some(o=>Math.hypot(o.x-x,o.y-y)<200)}
  hurt(b,d,by,ram){if(!b.alive)return 0;const real=Math.min(d,b.e);b.e-=d;if(d>.5)b.hurtAt=this.time;b.taken+=real;
    if(by){by.dmgTo[b.id]=(by.dmgTo[b.id]||0)+real;by.sc[ram?'ram':'bullet']+=ram?2*real:real;this.lastHit=this.time}
    if(b.e<=1e-9){b.alive=false;b.e=0;b.died=this.time;this.ev(b,'Died');if(by)this.ev(by,'Killed '+b.name);this.fx.push({x:b.x,y:b.y,t:0,r:60});
      if(by){by.kills++;by.sc[ram?'ramBonus':'bulletBonus']+=(ram?.3:.2)*by.dmgTo[b.id]}
      const left=this.bots.filter(o=>o.alive);for(const o of left)o.sc.survival+=50;
      if(left.length===1&&!this.lastGiven){this.lastGiven=true;left[0].sc.last+=10*(this.bots.length-1)}}
    return real}
  ev(b,m){const l=this.log&&this.log[b.id];if(l){l.push(this.time+'  '+m);if(l.length>200)l.shift()}}
  total(b){return Object.values(b.sc).reduce((a,v)=>a+v,0)}
  get over(){return this.bots.filter(b=>b.alive).length<2||this.time>=this.limit}
  step(){this.time++;const live=this.bots.filter(b=>b.alive);
    for(const b of live){if(!b.alive)continue;const [th,bt,gt,fp,rt]=b.ai(b,this);b.rcmd=rt;b.hitWall=false;
      if(fp>0&&b.heat<=0&&b.e>.2){const p=Math.min(clamp(fp,.1,3),b.e-.1);b.e-=p;b.heat=1+p/5;b.shots++;this.ev(b,'Fired bullet, power '+p.toFixed(1));const s=20-3*p;this.bullets.push({o:b,p,x:b.x+Math.cos(b.gun)*24,y:b.y+Math.sin(b.gun)*24,vx:Math.cos(b.gun)*s,vy:Math.sin(b.gun)*s})}
      b.heat=Math.max(0,b.heat-.1);
      const turn=clamp(bt,-1,1)*(10-.75*Math.abs(b.v))*D,g=clamp(gt,-1,1)*20*D;
      b.head=wrap(b.head+turn);b.gun=wrap(b.gun+turn+g);b.carry=turn+g;
      const want=clamp(th,-1,1)*8;const dv=want-b.v;const lim=Math.abs(want)<Math.abs(b.v)||want*b.v<0?2:1;b.v+=clamp(dv,-lim,lim);
      b.x+=Math.cos(b.head)*b.v;b.y+=Math.sin(b.head)*b.v;b.dist+=Math.abs(b.v);
      if(b.x<R||b.x>W-R||b.y<R||b.y>H-R){b.x=clamp(b.x,R,W-R);b.y=clamp(b.y,R,H-R);b.hitWall=true;if(Math.abs(b.v)>.5){b.walls++;this.ev(b,'Hit wall')}this.hurt(b,Math.max(Math.abs(b.v)/2-1,0));b.v=0}}
    for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){const a=live[i],c=live[j];if(!a.alive||!c.alive)continue;const dx=c.x-a.x,dy=c.y-a.y,d=Math.hypot(dx,dy)||1;if(d<R*2){
      const am=a.v*(Math.cos(a.head)*dx+Math.sin(a.head)*dy)>0,cm=c.v*(Math.cos(c.head)*dx+Math.sin(c.head)*dy)<0,ca=c.v*(Math.cos(c.head)*dx+Math.sin(c.head)*dy)>0,aa=a.v*(Math.cos(a.head)*dx+Math.sin(a.head)*dy)<0;
      const k=(R*2-d)/2/d;a.x=clamp(a.x-dx*k,R,W-R);a.y=clamp(a.y-dy*k,R,H-R);c.x=clamp(c.x+dx*k,R,W-R);c.y=clamp(c.y+dy*k,R,H-R);
      if(am)this.ev(a,'Rammed '+c.name);if(cm)this.ev(c,'Rammed '+a.name);if(!aa)a.v=0;if(!ca)c.v=0;this.hurt(c,.6,am?a:null,true);this.hurt(a,.6,cm?c:null,true)}}
    const bl=this.bullets;for(let i=0;i<bl.length;i++)for(let j=i+1;j<bl.length;j++){const p=bl[i],q=bl[j];if(p.dead||q.dead||p.o===q.o)continue;const dx=q.x-p.x,dy=q.y-p.y,vx=q.vx-p.vx,vy=q.vy-p.vy,u=clamp(-(dx*vx+dy*vy)/(vx*vx+vy*vy||1),0,1);if(Math.hypot(dx+vx*u,dy+vy*u)<5){p.dead=q.dead=true;this.fx.push({x:q.x,y:q.y,t:0,r:10})}}
    for(const q of this.bullets){if(q.dead)continue;const ox=q.x,oy=q.y;q.x+=q.vx;q.y+=q.vy;const l=q.vx*q.vx+q.vy*q.vy;
      for(const b of this.bots){if(!b.alive||b===q.o)continue;const u=clamp(((b.x-ox)*q.vx+(b.y-oy)*q.vy)/l,0,1);if(Math.hypot(ox+q.vx*u-b.x,oy+q.vy*u-b.y)<R){const real=this.hurt(b,4*q.p+2*Math.max(q.p-1,0),q.o);q.o.dealt+=real;q.o.hits++;b.hitBy={time:this.time};q.o.myHit={id:b.id,time:this.time};this.ev(b,'Hit by bullet from '+q.o.name+' (-'+real.toFixed(1)+')');this.ev(q.o,'Bullet hit '+b.name);if(q.o.alive)q.o.e+=3*q.p;q.dead=true;this.fx.push({x:b.x,y:b.y,t:0,r:22});break}}
      if(!q.dead&&(q.x<0||q.x>W||q.y<0||q.y>H)){q.dead=true;q.o.miss++}}
    this.bullets=this.bullets.filter(q=>!q.dead);
    if(this.time-this.lastHit>450)for(const b of this.bots)if(b.alive)this.hurt(b,.1);
    for(const b of this.bots){if(!b.alive)continue;const t=b.tgt;if(t&&!this.bots[t.id].alive)b.tgt=null;
      let spin;if(b.rcmd!==undefined)spin=clamp(b.carry+clamp(b.rcmd,-1,1)*45*D,-75*D,75*D);
      else{let want=45*D+b.carry;const melee=this.bots.length>2&&this.time%40<8;
        if(b.tgt&&!melee&&this.time-b.tgt.time<3){const a=wrap(Math.atan2(b.tgt.y-b.y,b.tgt.x-b.x)-b.radar);want=a+(a<0?-1:1)*.25}
        spin=b.carry+clamp(want-b.carry,-45*D,45*D)}
      b.prevRadar=b.radar;b.radar=wrap(b.radar+spin);let best=null,bd=1200;const prev=b.tgt;
      for(const o of this.bots){if(o===b||!o.alive)continue;const a=wrap(Math.atan2(o.y-b.y,o.x-b.x)-b.prevRadar),d=Math.hypot(o.x-b.x,o.y-b.y);
        if((spin>=0?a>=-.03&&a<=spin+.03:a<=.03&&a>=spin-.03)&&d<1200){b.seen[o.id]={id:o.id,x:o.x,y:o.y,e:o.e,time:this.time};if(d<bd){bd=d;best=o}}}
      if(best&&prev&&prev.id===best.id&&this.time-prev.time<=2&&this.time-best.hurtAt>2){const drop=prev.e-best.e;if(drop>=.099&&drop<=3.001)b.fired={time:this.time,p:drop,x:prev.x,y:prev.y}}
      if(best&&(!prev||prev.id!==best.id))this.ev(b,'Scanned '+best.name);
      if(best)b.tgt={id:best.id,x:best.x,y:best.y,v:best.v,head:best.head,e:best.e,time:this.time};
      if(b.tgt&&this.time-b.tgt.time<3)b.scans++;
      if(b.tgt){const c=Math.cos(wrap(Math.atan2(b.tgt.y-b.y,b.tgt.x-b.x)-b.gun));b.aimSum+=Math.pow((c+1)/2,8);b.aimN++}}}
}
