const $=id=>document.getElementById(id),KEY='neurobots-v3';
let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY))}catch(e){}
const KEY2=KEY+'-nb2';let saved2=null;try{saved2=JSON.parse(localStorage.getItem(KEY2));if(saved2&&saved2.w.length!==NW2)saved2=null}catch(e){}
let evo2=new Evo2(saved2||NB2_SEED),evo=new Evo(saved),training=true,turbo=false,showRadar=false,battle,brainNet,wait=0;
