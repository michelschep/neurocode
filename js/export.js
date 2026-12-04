var csFiles={};
function csExport(){const rows=[];const w=Array.from(evo.champ.w,v=>Number(v).toFixed(8));for(let i=0;i<w.length;i+=8)rows.push('        '+w.slice(i,i+8).join(', ')+',');
  return{'NeuroBot.js':`// NeuroBot snapshot, generation ${evo.gen}. Paste it in the bot editor as a new bot.\n// Uses Net, NI, wrap, clamp, W and H from this page.\nconst weights = [${Array.from(evo.champ.w).join(', ')}];\n\n${pretty(neural.toString())}\n\n${pretty(Net.toString())}\n\nreturn neural(new Net(Float32Array.from(weights)));\n`,
  'NeuroBot.cs':CS_TEMPLATE.replace('__GEN__',evo.gen).replace('__WEIGHTS__',rows.join('\n')),
  'NeuroBot.csproj':['<Project Sdk="Microsoft.NET.Sdk">','  <PropertyGroup>','    <OutputType>Exe</OutputType>','    <TargetFramework>net8.0</TargetFramework>','    <Nullable>enable</Nullable>','  </PropertyGroup>','  <ItemGroup>','    <PackageReference Include="Robocode.TankRoyale.BotApi" Version="1.*" />','  </ItemGroup>','</Project>',''].join('\n'),
  'NeuroBot.json':JSON.stringify({name:'NeuroBot',version:'1.0',authors:['Michel'],description:'Neural network bot evolved in NeuroBots Arena',platform:'.NET 8.0',programmingLang:'C# 12.0'},null,2),
  'NeuroBot.cmd':'dotnet run\r\n','NeuroBot.sh':'#!/bin/sh\ndotnet run\n'}}
const csShow=()=>{$('csCode').value=csFiles[$('csFile').value]||''};
$('csMake').onclick=()=>{csFiles=csExport();const el=$('csFile'),old=el.value;el.textContent='';for(const n in csFiles){const o=document.createElement('option');o.value=o.textContent=n;el.append(o)}el.value=old||'NeuroBot.cs';$('csCode').hidden=false;csShow()};
$('csFile').onchange=csShow;
$('csCopy').onclick=async()=>{if(!csFiles['NeuroBot.js'])$('csMake').onclick();const t=$('csCode');try{await navigator.clipboard.writeText(t.value);$('csCopy').textContent='Copied'}catch(e){t.focus();t.select();$('csCopy').textContent='Select and copy'}setTimeout(()=>$('csCopy').textContent='Copy file',2000)};
