const $=id=>document.getElementById(id),KEY='neurobots-v3';
let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY))}catch(e){}
let evo=new Evo(saved),training=true,turbo=false,showRadar=false,battle,brainNet,wait=0;
