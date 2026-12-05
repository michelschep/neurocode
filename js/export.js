var csFiles={},csName='NeuroBot';
const projectFiles=(name,description)=>({
  [name+'.csproj']:['<Project Sdk="Microsoft.NET.Sdk">','  <PropertyGroup>','    <OutputType>Exe</OutputType>','    <TargetFramework>net8.0</TargetFramework>','    <Nullable>enable</Nullable>','  </PropertyGroup>','  <ItemGroup>','    <PackageReference Include="Robocode.TankRoyale.BotApi" Version="1.*" />','  </ItemGroup>','</Project>',''].join('\n'),
  [name+'.json']:JSON.stringify({name,version:'1.0',authors:['Michel'],description,platform:'.NET 8.0',programmingLang:'C# 12.0'},null,2),
  [name+'.cmd']:'dotnet run\r\n',[name+'.sh']:'#!/bin/sh\ndotnet run\n'});
function csExport(bot='NeuroBot'){const name=bot.replace(/ /g,'');
  if(bot==='NeuroBot'){const rows=[],w=Array.from(evo.champ.w,v=>String(v));for(let i=0;i<w.length;i+=6)rows.push('        '+w.slice(i,i+6).join(', ')+',');
    return{'NeuroBot.cs':CS_TEMPLATE.replace('__GEN__',evo.gen).replace('__WEIGHTS__',rows.join('\n')),'NeuroBot.js':neuroSource(1),...projectFiles(name,'Neural network bot evolved in NeuroBots Arena')}}
  const two=bot==='NeuroBot 2';
  return{[name+'.cs']:csBot(bot,two?evo2.champ.w:null),[name+'.js']:two?neuroSource(2):sourceOf(SCRIPTS.findIndex(s=>s.name===bot)),...projectFiles(name,bot+' from NeuroBots Arena')}}
for(const n of ['NeuroBot','NeuroBot 2',...SCRIPTS.slice(0,BUILTIN).map(s=>s.name)]){const o=document.createElement('option');o.value=o.textContent=n;$('csBot').append(o)}
const csShow=()=>{$('csCode').value=csFiles[$('csFile').value]||''};
$('csMake').onclick=()=>{csName=$('csBot').value;csFiles=csExport(csName);const el=$('csFile');el.textContent='';for(const n in csFiles){const o=document.createElement('option');o.value=o.textContent=n;el.append(o)}el.value=csName.replace(/ /g,'')+'.cs';$('csCode').hidden=false;csShow()};
$('csBot').onchange=()=>$('csMake').onclick();
$('csFile').onchange=csShow;
$('csCopy').onclick=async()=>{if(!$('csCode').value)$('csMake').onclick();const t=$('csCode');try{await navigator.clipboard.writeText(t.value);$('csCopy').textContent='Copied'}catch(e){t.focus();t.select();$('csCopy').textContent='Select and copy'}setTimeout(()=>$('csCopy').textContent='Copy file',2000)};
