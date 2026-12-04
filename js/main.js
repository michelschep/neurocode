newBattle();
snapshot('On open');
loadFromArtifact();
new p5(p=>{let s=1,acc=0;const width=()=>Math.min(W,$('arena').clientWidth);
  p.setup=()=>{s=width()/W;p.createCanvas(W*s,H*s).parent('arena');p.textFont('monospace')};
  p.windowResized=()=>{s=width()/W;p.resizeCanvas(W*s,H*s)};
  p.draw=()=>{
    if(training){const end=performance.now()+(turbo?60:plan?40:8);do{if(evo.work()){saveLocal()}}while(performance.now()<end)}
    planTick(p.deltaTime);markAlive();
    if(!paused){acc+=Math.min(p.deltaTime,100)/1000*tps;for(;acc>=1;acc--)turn()}else acc=0;
    if(p.frameCount%10===0&&!paused)showConsole();
    p.scale(s);p.background(18,24,33);p.stroke(32,42,56);p.strokeWeight(1);for(let x=0;x<=W;x+=50)p.line(x,0,x,H);for(let y=0;y<=H;y+=50)p.line(0,y,W,y);
    for(const b of battle.bots){if(!b.alive)continue;
      if(showRadar){const a=wrap(b.radar-b.prevRadar);const c=p.color(b.col);c.setAlpha(28);p.noStroke();p.fill(c);p.arc(b.x,b.y,700,700,a>=0?b.prevRadar:b.radar,(a>=0?b.prevRadar:b.radar)+Math.max(Math.abs(a),.02),p.PIE)}
      p.push();p.translate(b.x,b.y);p.push();p.rotate(b.head);p.noStroke();p.fill(70);p.rect(-18,-18,36,8,2);p.rect(-18,10,36,8,2);p.fill(b.col);p.rect(-16,-11,32,22,3);p.pop();
      p.push();p.rotate(b.gun);p.fill(225);p.noStroke();p.rect(0,-3,27,6);p.fill(b.col);p.stroke(20);p.circle(0,0,17);p.pop();
      p.noStroke();p.fill(230);p.textAlign(p.CENTER);p.textSize(12);p.text(b.name+' '+Math.ceil(b.e),0,-27);p.pop()}
    p.noStroke();p.fill(255,230,120);for(const q of battle.bullets)p.circle(q.x,q.y,4+q.p*3);
    p.noFill();p.strokeWeight(3);for(const f of battle.fx){f.t++;p.stroke(255,150,60,255-f.t*14);p.circle(f.x,f.y,f.r*f.t/9)}battle.fx=battle.fx.filter(f=>f.t<18);
    p.noStroke();p.fill(200);p.textSize(14);p.textAlign(p.LEFT);p.text('Replaying champion of gen '+battle.gen,10,20);
    if(battle.over){const l=battle.bots.filter(b=>b.alive);p.textAlign(p.CENTER);p.textSize(30);p.fill(255);p.text(l.length===1?l[0].name+' wins the round':'Draw',W/2,H/2);if(match.round>=match.rounds&&match.rounds>1){const w=Object.entries(match.tot).sort((a,b)=>b[1].total-a[1].total)[0];const rank=Object.entries(match.tot).sort((a,b)=>b[1].total-a[1].total);p.fill(10,14,20,235);p.rect(180,110,440,80+rank.length*28,12);p.fill(255);p.textSize(22);p.text('Final ranking',W/2,145);p.textSize(16);rank.forEach(([n,t],i)=>{p.fill(t.col);p.text((i+1)+'. '+n+'  '+Math.round(t.total),W/2,185+i*28)})}}
    if(p.frameCount%10===0){const h=evo.hist.at(-1);$('stats').textContent=`Generation ${evo.gen} · evaluating ${evo.idx}/${POP} · best fitness ${h?h[0].toFixed(0):'–'}`}
  };
});
new p5(p=>{const w=()=>$('chart').clientWidth;p.setup=()=>{p.createCanvas(w(),110).parent('chart');p.frameRate(4)};p.windowResized=()=>p.resizeCanvas(w(),110);
  p.draw=()=>{p.clear();const h=evo.hist;if(h.length<2){p.fill(140);p.text('Waiting for generations…',4,50);return}const all=h.flat(),lo=Math.min(...all),hi=Math.max(...all,lo+1);
    [[1,'#6aa8ff'],[0,'#3ee6a8']].forEach(([k,c])=>{p.noFill();p.stroke(c);p.strokeWeight(2);p.beginShape();h.forEach((v,i)=>p.vertex(i/(h.length-1)*p.width,105-(v[k]-lo)/(hi-lo)*100));p.endShape()})}});
new p5(p=>{const w=()=>$('brain').clientWidth;p.setup=()=>{p.createCanvas(w(),372).parent('brain');p.frameRate(15)};p.windowResized=()=>p.resizeCanvas(w(),372);
  const IN=['gun error','gun error fine','bearing sin','bearing cos','distance','enemy lateral','enemy approach','speed','gun ready','energy','enemy energy','wall ahead','wall behind','wall side','scan age','clock','radar error','enemy fired'],OUT=['throttle','turn','gun','fire','radar'];
  p.draw=()=>{p.clear();const n=brainNet,L=105,Rr=p.width-70,M=(L+Rr)/2,yi=i=>12+i*20,yh=i=>20+i*26,yo=i=>40+i*68;
    const edge=(x1,y1,x2,y2,v)=>{if(Math.abs(v)<.35)return;p.stroke(v>0?p.color(62,230,168,Math.min(200,v*110)):p.color(255,107,94,Math.min(200,-v*110)));p.line(x1,y1,x2,y2)};
    let k=0;for(let h=0;h<NH;h++){k++;for(let i=0;i<NI;i++)edge(L,yi(i),M,yh(h),n.w[k++]*n.i[i])}for(let o=0;o<NO;o++){k++;for(let h=0;h<NH;h++)edge(M,yh(h),Rr,yo(o),n.w[k++]*n.h[h])}
    const node=(x,y,v)=>{p.stroke(120);p.fill(v>0?p.color(62,230,168,60+v*195):p.color(255,107,94,60-v*195));p.circle(x,y,12)};
    p.textSize(10);for(let i=0;i<NI;i++){node(L,yi(i),n.i[i]);p.noStroke();p.fill(160);p.textAlign(p.RIGHT,p.CENTER);p.text(IN[i],L-10,yi(i))}
    for(let h=0;h<NH;h++)node(M,yh(h),n.h[h]);for(let o=0;o<NO;o++){node(Rr,yo(o),n.o[o]);p.noStroke();p.fill(200);p.textAlign(p.LEFT,p.CENTER);p.text(OUT[o],Rr+10,yo(o))}}});
