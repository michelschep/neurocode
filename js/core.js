const W=800,H=600,R=18,PI2=Math.PI*2,D=Math.PI/180;
const NI=18,NH=12,NO=5,NW=(NI+1)*NH+(NH+1)*NO;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const wrap=a=>{a%=PI2;if(a>Math.PI)a-=PI2;if(a<-Math.PI)a+=PI2;return a};
function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}}
const gauss=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(PI2*Math.random());

class Net{
  constructor(w,shape=[NI,NH,NO]){const[ni,nh,no]=shape;this.ni=ni;this.nh=nh;this.no=no;this.w=w||Float32Array.from({length:(ni+1)*nh+(nh+1)*no},()=>gauss()*.6);this.i=new Float32Array(ni);this.h=new Float32Array(nh);this.o=new Float32Array(no)}
  run(inp){this.i.set(inp);let k=0;const w=this.w,NI=this.ni,NH=this.nh,NO=this.no;
    for(let h=0;h<NH;h++){let s=w[k++];for(let i=0;i<NI;i++)s+=w[k++]*inp[i];this.h[h]=Math.tanh(s)}
    for(let o=0;o<NO;o++){let s=w[k++];for(let h=0;h<NH;h++)s+=w[k++]*this.h[h];this.o[o]=Math.tanh(s)}
    return this.o}
}
