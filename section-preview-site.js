
const data = window.siteSections;
const app = document.querySelector('#app');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wideLayout = matchMedia('(min-width: 801px)');
const mapRightInset = width => Math.min(124, width * .092);
let diagramObserver;
let teachingHeaderObserver;
let terrainAnimation;
let terrainTimeout;
let roadGeometry;
let floodGeometry;
let parkGeometry;
const vegasParks = [
  ['Floyd Lamb Park',-115.263,36.319],
  ['Springs Preserve',-115.192,36.172],
  ['Desert Breeze Park',-115.274,36.125],
  ['Sunset Park',-115.110,36.068],
  ['Craig Ranch Park',-115.146,36.241],
  ['Wetlands Park',-115.014,36.095]
];
const dustBillows=Array.from({length:52},(_,index)=>({
  latitude:(index*73%59)/59,
  lag:(index*31%53)/53,
  radius:.055+(index*17%23)/260,
  phase:index*2.39996
}));
function drawDustStorm(ctx,x,y,mapWidth,mapHeight,time,blend){
  if(time<8.9 || time>=14.1)return;
  const arrival=blend(8.9,10.1);
  const passage=blend(9.1,13.9);
  const clearing=1-blend(12.6,14.1);
  const density=arrival*clearing;
  const frontAt=latitude=>-.24+1.68*passage
    +.085*Math.sin(latitude*7+passage*2)
    +.043*Math.sin(latitude*19-passage*4)
    +.32*(latitude-.5);
  const tones=['172,106,55','224,152,77','248,194,121','117,72,42'];
  for(const [index,billow] of dustBillows.entries()){
    const latitude=billow.latitude+.024*Math.sin(time*1.3+billow.phase);
    const center=frontAt(latitude)-billow.lag*.48;
    const radius=billow.radius*(1+.24*Math.sin(time*1.12+billow.phase));
    const opacity=density*(.22+.22*(1-billow.lag));
    const color=tones[index%tones.length];
    ctx.save();
    ctx.translate(x(center),y(latitude));
    ctx.scale(mapWidth*radius,mapHeight*radius*(1.1+billow.lag));
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,'rgba('+color+','+opacity+')');
    gradient.addColorStop(.5,'rgba('+color+','+opacity*.65+')');
    gradient.addColorStop(1,'rgba('+color+',0)');
    ctx.fillStyle=gradient;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  for(let index=0;index<170;index++){
    const latitude=(index*73%179)/179;
    const flight=((index*137%173)/173+(time-8.9)*.145)%1;
    const px=frontAt(latitude)-.57+flight*.76;
    const gust=.45+.55*Math.sin(Math.PI*flight)**2;
    const streak=(.007+(index%13)/950)*gust;
    ctx.beginPath();
    ctx.moveTo(x(px),y(latitude));
    ctx.quadraticCurveTo(x(px+streak*.55),y(latitude-.002),x(px+streak),y(latitude-.004));
    ctx.strokeStyle='rgba(255,214,148,'+density*gust*(.09+index%7*.038)+')';
    ctx.lineWidth=index%13===0?1.3:.65;
    ctx.stroke();
  }
}
function drawUrbanResilience(ctx, width, height, time) {
  const desktop = wideLayout.matches;
  const aspect = .52 * Math.cos(36.15*Math.PI/180)/.43;
  const mapWidth = Math.min(width*(desktop?.73:.96),height*(desktop?.83:.66)*aspect);
  const mapHeight = mapWidth/aspect;
  const left = desktop ? width-mapWidth-mapRightInset(width) : (width-mapWidth)*.5;
  const top = (height-mapHeight)*(desktop?.52:.4);
  const scale = Math.max(mapWidth,mapHeight);
  const blend = (start,end) => {
    const amount = Math.min(1,Math.max(0,(time-start)/(end-start)));
    return amount*amount*(3-2*amount);
  };
  const heat = blend(.3,1.9)*(1-.76*blend(5.5,6.7));
  const cooling = blend(2.4,4.4)*(1-.63*blend(5.5,6.7));
  const flooding = blend(5.6,6.8)*(1-blend(7.3,9.5));
  const settled = blend(14,17);
  const x = mapX => left + mapWidth*mapX;
  const y = mapY => top + mapHeight*mapY;
  const [west,south,east,north] = data.vegas.bounds;
  const project = (lon,lat) => [(lon-west)/(east-west),(north-lat)/(north-south)];
  if(parkGeometry?.width!==width || parkGeometry?.height!==height){
    const path=new Path2D();
    for(const {polygons} of data.vegas.parks){
      for(const polygon of polygons){
        for(const ring of polygon){
          ring.forEach(([lon,lat],index)=>{
            const [px,py]=project(lon,lat);
            if(index===0)path.moveTo(x(px),y(py));
            else path.lineTo(x(px),y(py));
          });
          path.closePath();
        }
      }
    }
    parkGeometry={width,height,path};
  }
  function glow(mapX,mapY,radius,color,strength) {
    const centerX=x(mapX);
    const centerY=y(mapY);
    const gradient=ctx.createRadialGradient(centerX,centerY,0,centerX,centerY,scale*radius);
    gradient.addColorStop(0,'rgba('+color+','+strength+')');
    gradient.addColorStop(1,'rgba('+color+',0)');
    ctx.fillStyle=gradient;
    ctx.fillRect(centerX-scale*radius,centerY-scale*radius,scale*radius*2,scale*radius*2);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(left,top,mapWidth+(desktop?mapRightInset(width)*.68:0),mapHeight);
  ctx.clip();
  glow(.46,.30,.26,'249,83,46',.75*heat);
  glow(.62,.60,.28,'254,132,57',.69*heat);
  glow(.86,.39,.20,'233,71,46',.58*heat);
  glow(.32,.76,.19,'239,113,50',.59*heat);
  const coolSites=vegasParks.map(([,lon,lat])=>project(lon,lat));
  for(const [px,py] of coolSites) glow(px,py,.075,'92,237,157',.67*cooling);
  if(roadGeometry?.width!==width || roadGeometry?.height!==height){
    const path=new Path2D();
    for(const line of data.vegas.roads){
      path.moveTo(x(line[0]/1000),y(line[1]/1000));
      for(let i=2;i<line.length;i+=2) path.lineTo(x(line[i]/1000),y(line[i+1]/1000));
    }
    const pixels=Math.min(devicePixelRatio,2);
    const raster=document.createElement('canvas');
    raster.width=Math.ceil(width*pixels);
    raster.height=Math.ceil(height*pixels);
    const ink=raster.getContext('2d');
    ink.scale(pixels,pixels);
    ink.lineWidth=desktop ? .68 : .52;
    ink.strokeStyle='#dadfbe';
    ink.stroke(path);
    roadGeometry={width,height,raster};
  }
  ctx.globalAlpha=.33+.17*heat+.16*settled;
  ctx.drawImage(roadGeometry.raster,0,0,width,height);
  ctx.globalAlpha=1;
  ctx.fillStyle='#72ad79bc';
  ctx.strokeStyle='#96c69499';
  ctx.lineWidth=.48;
  ctx.fill(parkGeometry.path);
  ctx.stroke(parkGeometry.path);
  for(const [px,py] of coolSites){
    if(cooling<=0) break;
    ctx.strokeStyle='rgba(200,255,166,'+.8*cooling+')';
    ctx.fillStyle='rgba(191,251,160,'+.9*cooling+')';
    ctx.beginPath();
    ctx.arc(x(px),y(py),4,0,Math.PI*2);
    ctx.fill();
    ctx.beginPath();
    ctx.setLineDash([2,4]);
    ctx.arc(x(px),y(py),scale*(.014+.039*blend(2.4,4.4)),0,Math.PI*2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if(flooding>0){
    if(floodGeometry?.width!==width || floodGeometry?.height!==height){
      const path=new Path2D();
      for(const polygon of data.vegas.floodAreas){
        for(const ring of polygon){
          ring.forEach(([lon,lat],index)=>{
            const [px,py]=project(lon,lat);
            if(index===0)path.moveTo(x(px),y(py));
            else path.lineTo(x(px),y(py));
          });
          path.closePath();
        }
      }
      floodGeometry={width,height,path};
    }
    ctx.fillStyle='rgba(61,179,247,'+flooding*.55+')';
    ctx.strokeStyle='rgba(135,218,255,'+flooding*.71+')';
    ctx.lineWidth=.8;
    ctx.fill(floodGeometry.path,'evenodd');
    ctx.stroke(floodGeometry.path);
  }
  drawDustStorm(ctx,x,y,mapWidth,mapHeight,time,blend);
  if(time>=13.8 && time<16.8){
    const storm=data.vegas.events.at(-1);
    const [px,py]=project(storm.lon,storm.lat);
    const haze=blend(13.8,14.4)*(1-blend(16.1,16.8));
    glow(px,py,.065,'137,157,245',.48*haze);
  }
  ctx.restore();
  const occupied=[];
  function label(name,lon,lat,color,{leftSide=false,dot=true}={}){
    const [px,py]=project(lon,lat);
    const anchorX=x(px);
    const anchorY=y(py);
    ctx.fillStyle=color;
    if(dot){
      ctx.beginPath();
      ctx.arc(anchorX,anchorY,2.9,0,Math.PI*2);
      ctx.fill();
    }
    const size=desktop?9:8;
    ctx.font=size+'px Lato,system-ui';
    ctx.strokeStyle='#0b1714';
    ctx.lineWidth=2.5;
    const nameWidth=ctx.measureText(name).width;
    for(const [dx,dy] of [[leftSide?-1:1,-4],[leftSide?1:-1,-4],[1,10],[-1,10]]){
      const tx=anchorX+(dx===1?5:-nameWidth-5);
      const ty=anchorY+dy;
      const box=[tx-2,ty-size-1,tx+nameWidth+2,ty+3];
      if(box[0]<0 || box[2]>width || box[1]<0 || box[3]>height)continue;
      if(occupied.some(([l,t,r,b])=>box[0]<r && box[2]>l && box[1]<b && box[3]>t))continue;
      occupied.push(box);
      ctx.strokeText(name,tx,ty);
      ctx.fillText(name,tx,ty);
      break;
    }
  }
  const [stripX,startY]=project(-115.172,36.143);
  const [,endY]=project(-115.172,36.083);
  ctx.beginPath();
  ctx.moveTo(x(stripX),y(startY));
  ctx.lineTo(x(stripX),y(endY));
  ctx.strokeStyle='#fbd67d';
  ctx.lineWidth=2.4;
  ctx.stroke();
  occupied.push([x(stripX)-4,y(startY),x(stripX)+4,y(endY)]);
  label('Las Vegas Strip',-115.172,36.137,'#fbd67d',{leftSide:true,dot:false});
  for(const event of data.vegas.events) {
    if(event.pin)label(event.pin,event.lon,event.lat,event.color,{leftSide:event.type==='flood'});
  }
  if(time>=9 && time<13.8){
    for(const site of data.vegas.dustSites)label(site.name+' · '+site.pm10,site.lon,site.lat,'#ffd299');
  }
  for(const place of [['Downtown Las Vegas',-115.145,36.174],['North Las Vegas',-115.116,36.208],['Henderson',-114.986,36.041],['Summerlin',-115.312,36.176],['Harry Reid Airport',-115.153,36.075]]){
    label(...place,'#e2e4d4',{dot:false});
  }
  for(const [name,lon,lat] of vegasParks)label(name,lon,lat,'#c6ef92',{dot:false});
  return data.vegas.events.map(event=>{
    const [px,py]=project(event.lon,event.lat);
    return [x(px),y(py)];
  });
}
function drawMapReference(ctx,width,height,zoom){
  const desktop=wideLayout.matches;
  const [west,south,east,north]=data.vegas.bounds;
  const aspect=.52*Math.cos(36.15*Math.PI/180)/.43;
  const mapWidth=Math.min(width*(desktop?.73:.96),height*(desktop?.83:.66)*aspect);
  const latitude=(south+north)/2;
  const pixelsPerKm=mapWidth*zoom/((east-west)*111.32*Math.cos(latitude*Math.PI/180));
  const distance=pixelsPerKm*5>105?2:5;
  const length=pixelsPerKm*distance;
  const right=width-(desktop?Math.max(22,mapRightInset(width)-75):14);
  const top=desktop?Math.max(28,height*.12):30;
  const panelWidth=Math.max(94,length+49);
  const left=right-panelWidth;
  ctx.save();
  ctx.globalAlpha *= .5;
  ctx.fillStyle='#101c18df';
  ctx.fillRect(left,top,panelWidth,44);
  ctx.strokeStyle='#e4ead8';
  ctx.fillStyle='#e4ead8';
  ctx.lineWidth=1.2;
  ctx.font='600 11px Lato,system-ui';
  ctx.textAlign='center';
  const center=left+16;
  ctx.fillText('N',center,top+14);
  ctx.beginPath();
  ctx.moveTo(center,top+19);
  ctx.lineTo(center+5,top+34);
  ctx.lineTo(center,top+31);
  ctx.lineTo(center-5,top+34);
  ctx.closePath();
  ctx.fill();
  const scaleCenter=left+33+(panelWidth-40)/2;
  const start=scaleCenter-length/2,end=scaleCenter+length/2,y=top+21;
  ctx.beginPath();
  ctx.moveTo(start,y-3);
  ctx.lineTo(start,y);
  ctx.lineTo(end,y);
  ctx.lineTo(end,y-3);
  ctx.stroke();
  ctx.fillText(distance+' km',scaleCenter,top+34);
  ctx.textAlign='right';
  ctx.font='400 .83rem Lato,system-ui';
  ctx.fillStyle='#f3f1e6';
  ctx.shadowColor='#101915';
  ctx.shadowBlur=4;
  ctx.fillText('Las Vegas Metropolitan Area',right,top-8);
  ctx.restore();
}

const crowdSummary=['Socio-environmental sustainability','Public green space at the center','Explore how place assessment, human behavior, human–nature interaction, urban sustainable development and urban socioeconomic studies connect.'];
const crowdWorkflow=['Park, mobility, landscape and neighborhood data','Compare evidence across spatial and temporal scales','Identify relationships to test'];
const crowdTopicDetails=[
  ['Place Assessment','Behavioral adaptation to extreme heat','How much does park use change during a heat event compared with its usual level?',[
    'Aggregated Cuebiq mobility records, park boundaries and extreme-heat event dates',
    'Park-level, event-based comparison of visits, dwell duration and nighttime share',
    'For each measure, subtract the seven-day pre-event baseline from its heat-event value. Positive and negative values show increases and decreases in use.'
  ]],
  ['Human Behavior','Park visitation and mobility','Track when people visit, how long they stay and how they move between places.',[
    'Aggregated mobile-location stops and visit records','Temporal rhythms and movement between locations','Compare peak periods, dwell times and aggregated transitions'
  ]],
  ['Human–Nature Interaction','Exposure and experience','Connect the landscape people encounter with the activities and experiences they report.',[
    'Street imagery, public reviews and geotagged posts','Visible greenery and reported experience','Compare greenery measures with coded activities and reported sentiment'
  ]],
  ['Urban Sustainable Development','Park access and neighborhood context','Compare who can reach public green space across different urban settings.',[
    'Land use, development patterns, park locations and ACS estimates','Park catchments and neighborhood characteristics','Join spatial layers and compare access across communities'
  ]],
  ['Urban Socioeconomic Studies','Housing and commercial activity','Examine the economic patterns around parks and nearby public space.',[
    'Housing prices, property locations and commercial visitation indicators','Distance to public green space and change over time','Compare associations across locations and time periods'
  ]]
];
function drawCrowdStory(ctx,width,height,time,playback){
  const targets=[];
  const desktop=wideLayout.matches;
  const cx=width*(desktop?.69:.5),cy=height*(desktop?.53:.65);
  const dot=(x,y,size,color)=>{
    ctx.beginPath();
    ctx.arc(x,y,size,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  };
  const themes=[
    ['Place Assessment','#b5d98b',[
      ['Park use',['Mobility records','Dwell time','Nighttime share']],
      ['Heat response',['Heat events','Pre-event baseline','Change in use']]
    ]],
    ['Human behavior','#9bcbb1',[
      ['Visit rhythms',['Visit counts','Dwell time','Peak periods','Seasonality']],
      ['Movement',['Approach routes','Repeat visits','Spatial reach']]
    ]],
    ['Human–nature interaction','#80cbd3',[
      ['Green exposure',['Street greenery','Canopy','Sky view']],
      ['Experience',['Activities','Public reviews','Sentiment','Shared photos']]
    ]],
    ['Urban Sustainable Development','#b0a2db',[
      ['Urban form',['Land use','Development intensity','Park access']],
      ['Neighborhoods',['ACS population','Household income','Age structure']]
    ]],
    ['Urban Socioeconomic Studies','#e6b47e',[
      ['Housing',['Sale prices','Property values','Proximity to parks']],
      ['Commercial vitality',['Business visits','Activity intensity','Peak hours']]
    ]]
  ];
  const radius=Math.min(width*(desktop?.195:.30),height*.28);
  const centerY=cy;
  function edge(from,to,color,opacity,bend=0){
    ctx.globalAlpha=opacity;
    ctx.strokeStyle=color;
    ctx.lineWidth=1.1;
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.quadraticCurveTo((from[0]+to[0])/2,(from[1]+to[1])/2+bend,...to);
    ctx.stroke();
  }
  const centers=themes.map((_,i)=>{
    const angle=-Math.PI/2+i*Math.PI*2/themes.length;
    return [cx+Math.cos(angle)*radius,centerY+Math.sin(angle)*radius*.81];
  });
  const rotation=reduceMotion.matches?0:time/17.6*Math.PI*2;
  const rotate=([x,y])=>{
    const dx=x-cx,dy=y-centerY;
    return [cx+dx*Math.cos(rotation)-dy*Math.sin(rotation),centerY+dx*Math.sin(rotation)+dy*Math.cos(rotation)];
  };
  for(const [i,j] of [[0,1],[0,2],[0,3],[0,4],[1,2],[2,3],[3,4]]){
    const from=rotate(centers[i]),to=rotate(centers[j]),bend=(i-j)*11;
    edge(from,to,themes[j][1],.26,bend);
    const p=reduceMotion.matches?.5:(time*.44+i*.29+j*.17)%1;
    ctx.globalAlpha=.9;
    dot(from[0]+(to[0]-from[0])*p,from[1]+(to[1]-from[1])*p+2*p*(1-p)*bend,2.8,themes[j][1]);
  }
  for(const [i,[name,color,branches]] of themes.entries()){
    const [baseX,baseY]=centers[i];
    const [x,y]=rotate(centers[i]);
    edge([cx,centerY],[x,y],color,.8,9);
    ctx.globalAlpha=1;
    const highlighted=playback.hoveredTopic===i;
    dot(x,y,highlighted?14:9,color);
    if(highlighted){
      ctx.beginPath();
      ctx.arc(x,y,18,0,Math.PI*2);
      ctx.strokeStyle='#f3f1e6';
      ctx.stroke();
    }
    ctx.font='600 '+(desktop?13:10)+'px Lato,system-ui';
    ctx.fillStyle='#f1f4e8';
    ctx.textAlign='center';
    ctx.fillText(name,x,y-15,radius*1.2);
    targets.push({x,y,halfWidth:Math.min(ctx.measureText(name).width,radius*1.2)/2+5,index:i,color});
    const direction=baseY<centerY?-1:1;
    for(const [j,[branch,metrics]] of branches.entries()){
      const branchPoint=[baseX+(j-.5)*radius*.78,baseY+direction*radius*.30];
      const [bx,by]=rotate(branchPoint);
      edge([x,y],[bx,by],color,.7,2);
      ctx.globalAlpha=1;
      dot(bx,by,4,color);
      ctx.font='600 '+(desktop?11:8)+'px Lato,system-ui';
      ctx.fillStyle=color;
      ctx.fillText(branch,bx,by+direction*9,radius*.71);
      for(const [k,metric] of metrics.entries()){
        const [mx,my]=rotate([branchPoint[0]+(k%2-.5)*radius*.34,branchPoint[1]+direction*(21+Math.floor(k/2)*15)]);
        edge([bx,by],[mx,my],color,.42,(k%2-.5)*9);
        ctx.globalAlpha=1;
        dot(mx,my,2.5,color);
        ctx.font='400 '+(desktop?9:7)+'px Lato,system-ui';
        ctx.fillStyle='#d3e4db';
        ctx.fillText(metric,mx,my+direction*7,radius*.32);
      }
    }
  }
  {
    ctx.globalAlpha=1;
    dot(cx,centerY,22,'#547c59');
    dot(cx,centerY,15,'#78a774');
    ctx.font='600 12px Lato,system-ui';
    ctx.textAlign='center';
    ctx.fillStyle='#edf1db';
    ctx.fillText('Public green space',cx,centerY+39);
    ctx.font='400 11px Lato,system-ui';
    ctx.fillStyle='#b3c7b7';
    ctx.fillText('Conceptual research relationships',cx,centerY+radius*1.44+21,width*.55);
  }
  ctx.textAlign='start';
  ctx.globalAlpha=1;
  playback.targets=targets;
}
function drawTerrain(canvas, mode, onStage, playback={}) {
  const context = canvas.getContext('2d');
  const duration = mode===0 ? 17 : 16.1;
  const slowdown=2;
  const rest=3;
  const stills = [0,1.7,4.4,7,11.9,15,17];
  let lastFrame;
  let elapsed=0;
  let still=0;
  let manuallySeeked=false;
  const cycleLength=duration*slowdown+rest;
  playback.seek=delta=>{
    elapsed=((elapsed+delta)%cycleLength+cycleLength)%cycleLength;
    manuallySeeked=true;
    if(reduceMotion.matches){
      still=Math.min(stills.length-1,Math.floor(elapsed/cycleLength*stills.length));
      cancelAnimationFrame(terrainAnimation);
      clearTimeout(terrainTimeout);
      terrainAnimation=requestAnimationFrame(frame);
    }
  };
  const palettes = ['190, 195, 195','255, 181, 111','125, 229, 227'];
  function frame(now) {
    const {width,height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio,2);
    if (canvas.width !== Math.floor(width*ratio) || canvas.height !== Math.floor(height*ratio)) {
      canvas.width = width*ratio;
      canvas.height = height*ratio;
    }
    context.setTransform(ratio,0,0,ratio,0,0);
    context.clearRect(0,0,width,height);
    if(lastFrame!==undefined&&!playback.paused&&!playback.dragging&&playback.hoveredTopic==null)elapsed+=Math.min((now-lastFrame)/1000,.12);
    lastFrame=now;
    const loopTime=elapsed%(duration*slowdown+rest);
    const time=reduceMotion.matches ? (mode<2 ? stills[still] : manuallySeeked?Math.min(loopTime/slowdown,duration):duration) : Math.min(loopTime/slowdown,duration);
    const fade = .45 + .55 * Math.min(time*2,1);
    const color = palettes[mode];
    if(mode===0){
      const offset=reduceMotion.matches?0:(elapsed*7)%61;
      canvas.parentElement?.style.setProperty('--climate-grid-offset',offset+'px');
    }
    if(mode!==0){
      const light = context.createRadialGradient(width*.72,height*.38,0,width*.72,height*.38,width*.51);
      light.addColorStop(0,'rgba('+color+',.22)');
      light.addColorStop(1,'rgba('+color+',0)');
      context.fillStyle = light;
      context.fillRect(0,0,width,height);
    }
    for(let col=1;mode!==0&&col<22;col++){
      const gridX=col*width/22;
      context.beginPath();
      context.moveTo(gridX,0);
      context.lineTo(gridX,height);
      context.strokeStyle='rgba('+color+',.075)';
      context.lineWidth=1;
      context.stroke();
    }
    if(mode===0){
      const zoom=reduceMotion.matches ? 1 : 1+.055*Math.sin(Math.PI*time/duration)**2;
      const anchorX=wideLayout.matches ? width-mapRightInset(width) : width*.5;
      const anchorY=height*.48;
      context.save();
      context.translate(anchorX,anchorY);
      context.scale(zoom,zoom);
      context.translate(-anchorX,-anchorY);
      const pins=drawUrbanResilience(context,width,height,time);
      context.restore();
      drawMapReference(context,width,height,zoom);
      onStage?.(time,pins.map(([x,y])=>[anchorX+(x-anchorX)*zoom,anchorY+(y-anchorY)*zoom]));
    } else if(mode===1)for (let ring=0;ring<15;ring++) {
      const radius=(ring+3)*width/93;
      context.beginPath();
      for(let i=0;i<=112;i++){
        const angle=i/112*Math.PI*2;
        const phase=time*.3+mode*1.5;
        const ripple=1+.13*Math.sin(angle*3+phase+ring*.075)+.075*Math.cos(angle*5-phase);
        const x=width*(.73+mode*.023)+Math.cos(angle)*radius*ripple;
        const y=height*.37+Math.sin(angle)*radius*ripple*.64 + Math.cos(angle)*radius*.21;
        if(i===0) context.moveTo(x,y);
        else context.lineTo(x,y);
      }
      context.strokeStyle='rgba('+color+','+(ring%5===0?.65:.33)*fade+')';
      context.lineWidth=ring%5===0?1.4:.62;
      context.stroke();
    }
    if(mode===2)drawCrowdStory(context,width,height,loopTime/slowdown,playback);
    if(time>=duration && reduceMotion.matches)return;
    if(reduceMotion.matches){
      terrainTimeout=setTimeout(()=>{
        if(!playback.paused&&!playback.dragging)still++;
        terrainAnimation=requestAnimationFrame(frame);
      },2150);
    } else {
      terrainAnimation=requestAnimationFrame(frame);
    }
  }
  terrainAnimation=requestAnimationFrame(frame);
}
function block(title, body, id = '') {
  return '<section class="block" id="' + id + '"><h2 class="section-heading">' + title + '</h2>' + body + '</section>';
}
const designAwards=[
  {id:'desert-heat',year:2024,title:'Urban Heat Island Effects in Desert Cities',credit:'International Design Awards · Bronze, Sustainable Urban Architecture',awardUrl:'https://www.idesignawards.com/books/IDA2024-book-ARCHITECTURE.pdf#page=83',pages:54,
    designYear:2024,status:'Conceptual Design',site:'Las Vegas, Nevada',certificate:'design/desert-heat-certificate.pdf',
    team:'Editor: Xiwei Shen. Associate editors: Mingze Chen, Karla Nicole, Rejndi Hylviu, and Mahzad Pourrokni. Assistant editor: Zheng Yin. Section editors: Anna Antidormi, Vivian Arredondo Rendon, Rebeca Barboza-Cordoba, Kimberly Deducin, Savannah Escalante, William McAdorey, Alejandro Medina, Tristan Moore, Dulce Oregel, Kevin Ortiz, Kyle Saca, Mckayla Smith, Julianna Souza, Michelle Squatrito, Marie Cassandra Tenorio, Julian Thomas, and Paul Wisner.',
    description:[
      'Adapting to Urban Heat Island Effects in Desert Cities uses Las Vegas to examine how streets, buildings, and landscapes shape heat exposure. The volume traces how paved surfaces, limited shade, and vegetation influence local temperatures and how extreme heat affects health, outdoor activity, and cooling demand. It connects this citywide context to site observations and material studies. Thermal images document differences among surfaces such as concrete and pavers, and the stormwater studies consider where runoff could support vegetation in a dry climate.',
      'The final section translates those observations into design proposals for places such as transit stops, sidewalks, and plazas. Shaded seating and planted bus-stop roofs address exposure while people wait for transit, while changes to pavement and planting explore how outdoor spaces could absorb and retain less heat. Drawings, physical models, and thermal observations show how these ideas could be tested at the site scale. Together, the proposals connect material selection, shade, vegetation, and water management to how people use public space during extreme heat.'
    ]},
  {id:'foodscape',year:2022,title:'Magical Foodscape',credit:'Landscape Institute Awards · Finalist, Innovation and Research Award',pages:154,previewTitle:'Project Content',
    designYear:2020,status:'Conceptual Design',site:'Chengdu, Xi’an, Wuhan, and Shanghai, China',
    certificate:'design/foodscape-certificate.pdf',publicationUrl:'https://ab.pensoft.net/book/129204/',
    team:'Xiwei Shen',
    description:[
      'Magical Foodscape examines how the layout of a city shapes access to food and the survival of local food businesses when supply chains are disrupted. The project began in a 2020 summer studio in response to shortages and disruptions during the COVID-19 pandemic. It compares Chengdu, Xi’an, Wuhan, and Shanghai, four cities with distinct culinary traditions and settlement patterns. The studio followed food from growing areas through transport and processing to markets, restaurants, and households. Mapping those networks alongside neighborhoods and public spaces helped the team examine where food-related activities cluster, how they depend on one another, and which parts of the network are vulnerable when a link is interrupted. The comparison also considers how everyday practices such as shopping and eating out sustain local food culture.',
      'The guidebook pairs each city’s maps with planning proposals. It explores where urban green space could accommodate food production, how neighborhood public spaces could support smaller markets and food businesses, and how those places might connect to the wider distribution network. The studio shared its proposals through online platforms and in-person outreach, then used public feedback to refine the strategies. The resulting guidebook, published by Pensoft in 2024, gives readers a way to examine food supply and public space together. It asks what cities can do in ordinary times to maintain local food culture and give communities more ways to obtain food when established routes are disrupted.'
    ]},
  {id:'slopey-garden',year:2020,title:'Slopey Garden',credit:'ASLA South Carolina Chapter Design Awards · Merit Award, Residential Design',pages:15,
    designYear:2019,status:'Construction Completed',site:'Solana Beach, California · 3,500 sq ft · Residential hillside',
    team:'Xiwei Shen and Chenzhe Zhang',certificate:'design/slopey-garden-certificate.pdf',
    description:[
      'Slopey Garden reimagines a 3,500-square-foot residential hillside in Solana Beach, California. The steepest part of the site exceeds 50 degrees. Over time, runoff washed soil past the existing retaining structures, exposing tree roots and damaging sections of wall. The side yard was difficult to navigate after dark, and the steep backyard was hard to reach and maintain. After ten days of on-site discussions with the homeowner, the design team developed a grading plan that balances cut and fill so excavated soil stays on the property. Gentler grades, new and repaired retaining walls, and plantings with strong root systems work together to stabilize the slope. Low-maintenance plants, including succulents, are grouped into six irrigation zones, and low semicircular walls hold soil around the exposed roots of existing trees.',
      'The redesign organizes the yard into three usable levels. The lowest terrace provides private seating and space for entertaining, the middle terrace is set aside for growing food, and the upper terrace overlooks the garden. A path leads into the lower yard, and stairs provide access to the upper levels. Solar lighting makes the route easier to follow after dark, while taller plantings screen the garden from outside views. Keeping the main activities on terraces gives the homeowner places to sit, garden, and look out over the site without having to cross the steepest ground.'
    ]},
  {id:'phyto',year:2020,title:'Phyto! A Responsive Remediation System for Landscape Recovery',credit:'ASLA South Carolina Chapter Design Awards · Merit Award',pages:52,
    centerCover:true,
    designYear:2019,status:'Conceptual Design',site:'Brownfield demonstration sites in Greater Boston, Massachusetts',
    team:'Xiwei Shen, Qiaoqi Dai, and Adam Ng',certificate:'design/phyto-certificate.pdf',
    description:[
      'Phyto! develops a planting-based framework for brownfield recovery in Greater Boston. The guidebook uses soil testing and site surveys to compare conditions across demonstration sites, including differences in lead concentrations and other soil characteristics. It matches those conditions with plant characteristics to develop planting strategies suited to individual sites. The framework gives community groups and land managers a way to assess where planting could improve ecological conditions and where contamination or site constraints call for a different response.',
      'The project treats phytoremediation as a long-term landscape strategy. It begins with site assessment, uses the results to guide plant selection, and asks whether the proposed use and redevelopment schedule leave enough time for plants to establish and affect soil conditions. The guidebook translates that sequence into a method that can be adapted across sites, with the pace of recovery shaping decisions about when and how a site could be reused.'
    ]},
  {id:'arlington',year:2019,title:'Forehead of Arlington National Cemetery',credit:'Boston Society of Landscape Architects Design Awards · Merit Award',pages:62,pdf:'design/arlington-studio-submission.pdf',
    designYear:2018,status:'Conceptual Design',site:'Arlington National Cemetery entrance precinct, Arlington, Virginia',
    team:'Xiwei Shen',certificate:'design/arlington-certificate.jpg',
    video:'design/arlington-studio-animation.mp4',
    videoPoster:'design/arlington-studio-submission-page-01.jpg',coverImage:'design/arlington-book-cover.jpg',
    supplemental:[{file:'design/arlington.pdf',label:'Download Award Portfolio'}],
    description:[
      'To Loved Ones reimagines the entrance precinct of Arlington National Cemetery. Site observations identified an unclear drop-off area, conflicts among pedestrians, trams, and vehicles, and queues at the Welcome Center. The proposal reallocates space for arrival and uses the site’s roughly 30-foot elevation change to separate some routes vertically. Planting makes the boundaries between uses easier to read while integrating bridges, tunnels, and grade changes into the landscape. Historical inscriptions along the route would introduce visitors to the cemetery’s history as they arrive.',
      'The proposal also sets aside private spaces for funeral gatherings away from the busiest public routes. Layered grades and planting create visual separation between gatherings, while large windows in the funeral buildings frame views of the cemetery landscape. The design balances the practical demands of a heavily visited entrance with the privacy and quiet families need when they come to remember someone.'
    ]},
  {id:'bloom',year:2018,title:'Bloom! A Dynamic Landscape Biological System',credit:'National ASLA Student Awards · Honor Award, Analysis and Planning',pages:15,
    coverImage:'design/bloom-cover.jpg',
    awardUrl:'https://www.asla.org/awards-events-main-landing/honors-awards/pro-student-awards/2018-student-awards/492728',
    status:'Conceptual Design',site:'Trinity River corridor, Fort Worth, Texas',team:'Xiwei Shen, Jiawen Chen, and Chengzhe Zhang',
    certificate:'design/bloom-certificate.jpg',
    slideCaptions:[
      'The opening board introduces three research questions about the role of algae in landscape design.',
      'The diagram compares how green and red algal blooms affect waterways and human activity.',
      'The board maps the Fort Worth study area and outlines potential ecological and economic uses for algae.',
      'The site inventory identifies three locations for intervention: the former treatment plant, Gateway Park ponds, and the land between the Trinity River and I-30.',
      'The master plan traces the movement of water and other resources among the six proposed systems.',
      'The algae laboratory plan shows how the former wastewater treatment plant could be adapted for the new program.',
      'The reuse diagrams assign new roles to the existing tanks and buildings and show how those spaces would work together.',
      'System 01 diagrams the proposed relationship between algae, fish production, and water filtration at the laboratory.',
      'System 02 explores diatom-based soil amendments for the proposed planting at the laboratory site.',
      'System 03 links the laboratory to a bioluminescent wayfinding concept in Gateway Park.',
      'The Gateway Park plan locates the lighting loop, freshwater ponds, and algae ponds within the proposed public landscape.',
      'System 04 illustrates how the bioluminescent water loop would change the experience of the park from day to night.',
      'System 05 shows how reconnecting the ponds could support freshwater filtration, recreation, and public learning.',
      'System 06 uses a roadside loop to make algae processes visible along Interstate 30.',
      'The final board connects the six systems back to the three research questions that opened the project.'
    ],
    description:[
      'Bloom! examines how landscape design could respond to recurring algal blooms along the Trinity River in Fort Worth, Texas. The study begins at an abandoned wastewater treatment plant and the adjacent Gateway Park, where blooms affect former treatment basins and disconnected wetland ponds. It extends to a third site along Interstate 30 to ask how the same ecological issue might be addressed in a transportation corridor. Across these settings, the project considers algae as both a water-quality concern and a possible design material. It proposes reusing the former treatment plant as a laboratory with three functions: filtering water for potential reuse, studying diatom-based soil amendments, and supplying bioluminescent algae for a lighting concept.',
      'At Gateway Park, the proposal reconnects isolated ponds and uses paths to bring visitors past different water and planting conditions. A separate elevated water loop explores how bioluminescence could make biological activity visible after dark and change how visitors experience the park. Along Interstate 30, the final system extends the concept to a roadside algae loop designed to make these processes visible from the transportation corridor. Together, the six systems illustrate how industrial reuse, wetland restoration, and public space could be planned as parts of the same river landscape.'
    ]},
  {id:'korea-remade',year:2018,title:'Korea Remade: A Guide to the Reuse of the DMZ and Hinterlands towards Unification',credit:'National ASLA Student Awards · Award of Excellence, Communications',pages:15,coverPage:2,previewTitle:'Project Content',
    designYear:2018,status:'Conceptual Design',site:'Korean Demilitarized Zone and surrounding areas',
    team:'Xiwei Shen, Jiawen Chen, and Siyu Jiang',certificate:'design/korea-remade-certificate.jpg',
    supplemental:[
      {file:'design/korea-remade-agriculture.pdf',title:'Agriculture Guide',pages:16},
      {file:'design/korea-remade-tourism.pdf',title:'Tourism Guide',pages:14},
      {file:'design/korea-remade-energy.pdf',title:'Energy Guide',pages:14}
    ],
    description:[
      'Korea Remade investigates how landscape planning could support cooperation and future reuse along the Korean Demilitarized Zone. The project grew out of a design studio that visited the DMZ and its hinterlands and spoke with local residents and planners. Those conversations informed three illustrated guides on food security, tourism, and energy. Each guide identifies a regional issue, examines where a proposal could be applied, and develops design prototypes for readers ranging from farmers and visitors to public planners.',
      'The agriculture guide studies the landscapes around Cheorwon and Pyonggang and proposes farming strategies for both lowland fields and sloped terrain. The tourism guide considers how sites associated with the Korean War could become places for remembrance and education as access conditions change. The energy guide considers watershed restoration alongside alternatives such as wind, solar, and energy recovery from municipal waste. Together, the guides use maps, site studies, and design prototypes to show what long-term cooperation across the border could mean for the landscapes and communities on either side.'
    ],
    slideCaptions:[
      'A timeline traces major events on the Korean Peninsula and establishes the historical context for the proposal.',
      'The three guidebooks address agriculture, tourism, and energy as starting points for landscape planning.',
      'The project used both printed guides and an online edition to reach different audiences.',
      'The tourism proposal considers how landscapes associated with the Korean War could support remembrance and public education.',
      'A printed spread from the DMZ Tourism Guide shows how the project communicates its proposals.',
      'The online tourism guide presents the same study through a digital interface.',
      'The energy proposal brings together watershed restoration and alternative sources of regional energy.',
      'A printed spread from the DMZ Energy Guide illustrates the proposed landscape strategies.',
      'The online energy guide presents the site analysis and proposals in digital form.',
      'The agriculture proposal links food security to field patterns, water, and terrain near the DMZ.',
      'A printed spread from the DMZ Agriculture Guide illustrates strategies for different landscape conditions.',
      'The online agriculture guide makes the study accessible through a digital interface.',
      'The three printed guides form a series for readers with different interests in the region.',
      'At the Korea DMZ Design Forum, the studio discussed the proposals with planners familiar with the region.',
      'Field visits helped the team relate the guidebook proposals to existing landscapes around the DMZ.'
    ]},
  {id:'disaster-autopsy',year:2017,title:'Disaster Autopsy Model',credit:'National ASLA Student Awards · Honor Award, Analysis and Planning',pages:15,previewTitle:'Project Content',
    awardUrl:'https://www.asla.org/awards-events-main-landing/honors-awards/pro-student-awards/2017-student-awards/332559',
    status:'Conceptual Design',site:'Baton Rouge, Louisiana',team:'Xiwei Shen and Donguk Lee',certificate:'design/disaster-autopsy-certificate.jpg',
    description:[
      'Disaster Autopsy Model examines the August 2016 cloudburst that flooded parts of East Baton Rouge Parish. The team used site visits, photographs, video, and interviews to reconstruct how the flood unfolded and how it affected homes, businesses, and public infrastructure. Maps compare the observed flooding and bayou backflow with the areas identified on conventional flood maps. The project uses those differences to ask how planning could account for intense local rainfall and the ways development has altered drainage.',
      'The proposal pairs regional flood infrastructure with neighborhood interventions. The BTR Blue Network would connect existing ponds, lakes, and levees and add overflow storage near the confluence of the Amite and Comite rivers. A green belt would provide space to detain floodwater, and a network of towers would convey warnings and help people find their way during emergencies. At the neighborhood scale, planted buffers on vacant lots would help filter runoff. A public art trail would make drainage features such as culverts and canals visible so residents can understand how water moves through their city.'
    ],
    slideCaptions:[
      'The opening board compares the scale of the August 2016 rainfall and flooding with other events and familiar bodies of water.',
      'The work-flow diagrams trace how the team studied the storm, its effects, and the conditions it left behind.',
      'The flood map contrasts conventional flood zones with the backflow and inundation observed during the cloudburst.',
      'The project overview maps the proposed intervention sites and places them along a timeline of responses.',
      'The cost analysis compares the proposal with two earlier infrastructure projects.',
      'The BTR Blue Network connects scattered ponds into a regional flood-reduction system.',
      'The green belt proposal uses a bottomland hardwood forest as part of a floodwater detention landscape.',
      'The network diagram illustrates how a series of weirs could slow the discharge of water into the river.',
      'Planting diagrams explore how vegetation mats could improve habitat and filter stormwater.',
      'The light tower concept combines water-level monitoring with emergency alerts and wayfinding.',
      'Site plans show how flood buffers could fit into different neighborhood conditions.',
      'The toolkit illustrates planting and site strategies for flood-prone parcels.',
      'The diagrams compare ways vacant land could be reused for runoff filtration and public learning.',
      'The proposed art trail connects cultural sites and makes the drainage network visible to the public.',
      'A culvert marker illustrates how an everyday drainage feature could become part of the interpretive trail.'
    ]}
].map(project=>({pdf:'design/'+project.id+'.pdf',...project,credit:project.year+' '+project.credit}));

function designProjectGroups(){
  return block('Selected Award-Winning Projects','<div class="paper-grid">'+
    designAwards.map(project=>portfolioCard(project,'design')).join('')+'</div>');
}

function renderDesignProject(id){
  const project=designAwards.find(item=>item.id===id);
  if(!project)return false;
  const title=escapePaperText(project.title);
  const credit=escapePaperText(project.credit);
  const award=project.awardUrl ? '<a href="'+project.awardUrl+'" target="_blank" rel="noopener">'+credit+'</a>' : credit;
  const facts=[
    ['Design Year',project.designYear],
    ['Project Status',project.status],
    ['Site Location',project.site],
    ['Design Team',project.team]
  ].filter(([,value])=>value).map(([label,value])=>
    '<p><strong class="project-credit-label">'+label+':</strong> '+escapePaperText(String(value))+'</p>').join('');
  const certificate=project.certificate;
  const certificateImage=certificate?.replace(/\.pdf$/,'.jpg');
  const supplemental=(project.supplemental??[]).filter(item=>item.label).map(({file,label})=>'<a href="'+file+'" download>'+label+'</a>').join('');
  const publication=project.publicationUrl ? '<a href="'+project.publicationUrl+'" target="_blank" rel="noopener">View Book on Pensoft</a>' : '';
  const certificateStyle=['slopey-garden','arlington','phyto','korea-remade','disaster-autopsy'].includes(id) ? ' '+id+'-certificate' : '';
  const certificateClass=certificateStyle+(['bloom','korea-remade','disaster-autopsy'].includes(id) ? ' large-certificate' : '');
  const certificateArt='<span class="certificate-art"><img src="'+certificateImage+'" alt="Award certificate for '+title+'"></span>';
  const certificatePreview=certificate ? '<figure class="teaching-certificate clean-certificate'+certificateClass+'"><a href="'+certificate+
    '" target="_blank" rel="noopener" data-enlarge-certificate aria-label="Enlarge award certificate">'+certificateArt+'</a></figure>' : '';
  const certificateDialog=certificate ? '<dialog class="certificate-dialog clean-certificate'+certificateClass+'" aria-label="Enlarged award certificate"><form method="dialog"><button type="submit">Close</button></form>'+
    certificateArt+'</dialog>' : '';
  const description=project.description?.map(paragraph=>'<p>'+escapePaperText(paragraph)+'</p>').join('') ?? data.projects[id]?.body ?? '';
  const statement=description ? block('Project Statement',description,'project-statement') : '';
  const previewTitle=project.previewTitle ?? (project.awardDocument ? 'Award Certificate' : project.excerpt ? 'Project Preview' : 'Project Slides');
  const slides=portfolioPdfSlides(project,project.pages);
  const guideReaders=(project.supplemental??[]).filter(guide=>guide.pages).map(guide=>({
    title:guide.title,
    id:guide.file.split('/').at(-1).replace(/\.pdf$/,''),
    slides:portfolioPdfSlides({title:guide.title,pdf:guide.file},guide.pages)
  }));
  const guides=guideReaders.map(guide=>projectSlideReader(guide.title,guide.slides,'',guide.id)).join('');
  const caption=project.slideCaptions ? '<p class="project-slide-caption" aria-live="polite">'+
    escapePaperText(project.slideCaptions[0])+'</p>' : '';
  const animation=project.video ? block('Project Animation',
    '<video controls playsinline preload="metadata" poster="'+project.videoPoster+'" aria-label="STU 1405 final submission animation"><source src="'+project.video+
    '" type="video/mp4"><a href="'+project.video+'">Open project animation</a></video>','project-animation') : '';
  app.innerHTML='<article class="page paper-page teaching-project-page">'+
    '<div class="teaching-project-header"><div><a class="back" href="#design">Go Back</a><h1>'+title+'</h1><p>'+award+'</p>'+facts+
    '<div class="paper-actions"><a href="'+project.pdf+'" download>'+ (project.awardDocument?'Download Certificate':'Download PDF')+
    '</a>'+supplemental+publication+'</div></div>'+certificatePreview+'</div>'+statement+projectSlideReader(previewTitle,slides,caption)+guides+animation+certificateDialog+'</article>';
  document.title=project.title+' | Xiwei Shen';
  if(certificate)alignTeachingCertificate();
  bindProjectReader(slides);
  for(const guide of guideReaders)bindProjectReader(guide.slides,app.querySelector('#'+guide.id));
  return true;
}
const teachingGroups=[
  {heading:'Studio Projects',school:'Shanghai Jiao Tong University',role:'Faculty Advisor',advisorPosition:'Teaching Fellow',projects:[
    {id:'campusfight',title:'Campus Fight! A Guidebook for Campus Transformation',credit:'2022 Architecture MasterPrize · Honorable Mention, Student Category',students:'Zheng Yin, Yuxuan Cai, Yuhui Yang, Chenyuan Zhang, Mingze Chen, Yufan Xu, Chenye Yang, Yue Chen, Le Zhang, Jiayuan Wu, Mianzhi Wu',pdf:'teaching/campus-fight.pdf'},
    {id:'plant-to-plants',title:'Plant to Plants: Transforming Abandoned Industrial Land into Green Public Space',credit:'2022 Architecture MasterPrize · Honorable Mention, Student Category',students:'Jishu Huang, Jiong Wu, Cheng Yin, Olivia Wu, Shenqian Wang, Yuxuan Cai',awardUrl:'https://architectureprize.com/winners/winner.php?id=6100&mode=hm&compID=12798',pdf:'teaching/plant-to-plants.pdf'},
    {id:'foodscape',title:'Magical Foodscape: A Guidebook for Re-planning the Cities Based on the Culture, Food and the Built Environment',credit:'2021 ASLA Student Awards · Honor Award, Student Collaboration',students:'Mingze Chen, Yuxuan Cai, Zheng Yin, Siyi Chen, Yuxi Wang, Yiling Zhang, Junwen Zheng, Lan Yao, Zhi Wang, Yue Zhang, Rui Wang, Shengqian Wang, Muyun Zhu, Jing Pang, Lingzhi Liu',awardUrl:'https://www.asla.org/awards-events-main-landing/honors-awards/pro-student-awards/2021-student-awards/3468',pdf:'teaching/foodscape.pdf'}
  ]},
  {school:'Guangzhou Academy of Fine Arts',advisorPosition:'Teaching Fellow',projects:[
    {id:'oyster-shell-wall',title:'The Cultural Inheritance and Artistic Innovation of Oyster Shell Walls',credit:'2025 Architecture MasterPrize · Student Landscape Architecture Award, Educational Landscape',role:'Faculty Advisor',pdf:'teaching/oyster-shell-wall.pdf',coverPage:3},
    {id:'observing-wind',title:'Observing Wind, Shaping Realm: A Study on the Construction Strategy of Human Settlement Environment',credit:'2026 Architecture MasterPrize · Student Landscape Architecture Award, Educational Landscape',students:'Xinyue Liu, Yipian Luo, Huier Wen, Yuhao Ge, Jianbo Zhao, Hang Xu, Jinze Gong, Kaiyuan Wang, Jielin Chen, Jiangyin Wu, Xinhao Zhou, Zelong Zhang, Kaiyu Wang',role:'Faculty Advisor',pdf:'teaching/observing-wind.pdf'}
  ]},
  {school:'University of Nevada, Las Vegas',advisorPosition:'Assistant Professor',projects:[
    {id:'oasis',title:'OASIS',credit:'2023 World Landscape Architecture Student Awards · Merit Award, Concept – Small Design',students:'Yuxuan Cai, Brenden Berry, Danthai Dimalanta, Cloudia Wooten, Alyssa Gainey, Kiayna Ford, Kaulupali Makaneole, Julian Thomas, Irina Koleva, Rejndi Hylviu, Saul Cardenas-Meza, Nicholas Saito, Blaise Madayag, Karla Nicole Opiniano',role:'Faculty Advisor',pdf:'teaching/oasis.pdf'},
    {id:'bombay-beach',title:'Reviving Bombay Beach: Landscape Renewal at the Salton Sea',credit:'2026 International Architecture &amp; Design Awards · Platinum Winner, Coastal &amp; Waterfront Landscape Design',students:'Dawn Castro',role:'Faculty Advisor',pdf:'teaching/bombay-beach.pdf'},
    {id:'humane-practicality',title:'Humane Practicaility: Aiding the Homeless and Crime Crisis in San Bernardino',credit:'2026 International Architecture &amp; Design Awards · Platinum Winner, Public &amp; Urban Landscape Design',students:'Carlos Holguin',role:'Faculty Advisor',pdf:'teaching/humane-practicality.pdf',coverPage:2},
    {id:'land280',title:'LAND 280 · Landscape Architecture Foundation Studio',role:'Instructor',studio:true,coverImage:'teaching/land280-photo-09.jpg'},
    {id:'uhi',title:'LAND 330 · Design with Climate',role:'Instructor',elective:true,pdf:'teaching/uhi.pdf',coverImage:'teaching/land330-ground-matters-page-01.jpg'},
    {id:'land330-ground-matters',title:'Ground Matters: Investigating Runoff Infiltration and Thermal Impact in Varied Soils',credit:'Michelle Squatrito, William McAdorey, Kimberly Deducin, Julianna Souza',role:'Instructor',course:'uhi',pdf:'teaching/land330-ground-matters.pdf'},
    {id:'land330-green-roofs',title:'Using Green Infrastructure to Mitigate UHI in Las Vegas',credit:'McKayla Smith and Tristan Moore',role:'Instructor',course:'uhi',pdf:'teaching/land330-green-roofs.pdf'},
    {id:'land330-urban-trees',title:'Cooling UHIs with Urban Trees',credit:'Marie Cassandra Tenorio',role:'Instructor',course:'uhi',pdf:'teaching/land330-urban-trees.pdf'},
    {id:'land330-passive-energy',title:"Combating Urban Heat Island with Passive Energy",credit:"Alejandro Medina",role:'Instructor',course:'uhi',pdf:'teaching/land330-passive-energy.pdf'},
    {id:'land330-towering-structures',title:"Towering Structures",credit:"Anna Antidormi",role:'Instructor',course:'uhi',pdf:'teaching/land330-towering-structures.pdf'},
    {id:'land330-shading-las-vegas',title:"Shading Las Vegas",credit:"Dulce Oregel",role:'Instructor',course:'uhi',pdf:'teaching/land330-shading-las-vegas.pdf'},
    {id:'land330-pavements-shade',title:"Pavements & UHI: Shade Design",credit:"Julian Thomas",role:'Instructor',course:'uhi',pdf:'teaching/land330-pavements-shade.pdf'},
    {id:'land330-cooler-hardscape',title:"Coated Sensor Bollard",credit:"Kevin Ortiz",role:'Instructor',course:'uhi',pdf:'teaching/land330-cooler-hardscape.pdf'},
    {id:'land330-intermittent-wetlands',title:"Wetlands + UHI",credit:"Kyle Saca",role:'Instructor',course:'uhi',pdf:'teaching/land330-intermittent-wetlands.pdf'},
    {id:'land330-naturalized-wash',title:"Wildlife Corridors and UHI",credit:"Paul Wisner",role:'Instructor',course:'uhi',pdf:'teaching/land330-naturalized-wash.pdf'},
    {id:'land330-shade-oasis',title:"Shade Oasis: Urban Heat Islands and Transportation Infrastructure",credit:"Rebeca Barboza",role:'Instructor',course:'uhi',pdf:'teaching/land330-shade-oasis.pdf'},
    {id:'land330-parks-heat-safety',title:"Crime & Urban Heat Island",credit:"Savannah Escalante",role:'Instructor',course:'uhi',pdf:'teaching/land330-parks-heat-safety.pdf'},
    {id:'land330-brownfield-renewal',title:"Brownfield Sites and Urban Heat Island in Las Vegas",credit:"Vivian Arredondo Rendon",role:'Instructor',course:'uhi',pdf:'teaching/land330-brownfield-renewal.pdf'},
    {id:'gis',title:'LAND 467 · GIS in Landscape Architecture',role:'Instructor',elective:true,channel:'https://www.youtube.com/@GisUnlv',coverImage:'teaching/land467-flood-page-01.jpg'},
    {id:'land467-davis',title:"Habitat Suitability at the Henderson Bird Viewing Preserve",credit:"Andie Davis",role:'Instructor',course:'gis',pdf:'teaching/land467-davis.pdf'},
    {id:'land467-mendoza',title:"Lahaina Wildfire Risk",credit:"Ciarei Lei Mendoza",role:'Instructor',course:'gis',pdf:'teaching/land467-mendoza.pdf'},
    {id:'land467-gonzalez',title:"Public Park Accessibility in East Las Vegas",credit:"Saira Gonzalez",role:'Instructor',course:'gis',pdf:'teaching/land467-gonzalez.pdf'},
    {id:'land467-haskell',title:"Donner Summit Wildfire Risk Mapping",credit:"Natalie Haskell",role:'Instructor',course:'gis',pdf:'teaching/land467-haskell.pdf'},
    {id:'land467-flood',title:"Las Vegas Flood Risk Analysis",credit:"William McAdorey",role:'Instructor',course:'gis',pdf:'teaching/land467-flood.pdf'},
    {id:'land467-tahoe',title:"Lake Tahoe Erosion Potential",credit:"Anna Antidormi",role:'Instructor',course:'gis',modelOnly:true,pdf:'teaching/land467-tahoe.pdf'},
    {id:'land467-barboza',title:"Cool Commutes, Cool Communities",credit:"Rebeca Barboza",role:'Instructor',course:'gis',pdf:'teaching/land467-barboza.pdf'},
    {id:'land467-saca',title:"Stormwater Suitability Map",credit:"Kyle Saca",role:'Instructor',course:'gis',pdf:'teaching/land467-saca.pdf'},
    {id:'land467-smith',title:"Physical GIS Model",credit:"McKayla Smith",role:'Instructor',course:'gis',modelOnly:true,pdf:'teaching/land467-smith.pdf'},
    {id:'land467-arredondo',title:"Physical GIS Model: Priority Mapping",credit:"Vivian Arredondo Rendon",role:'Instructor',course:'gis',modelOnly:true,pdf:'teaching/land467-arredondo.pdf'},
    {id:'land467-model1',title:'Physical GIS Model',course:'gis',modelOnly:true,pdf:'teaching/land467-model1.pdf'},
    {id:'land467-layered-model',title:'Layered Map of the Las Vegas Valley',course:'gis',modelOnly:true,pdf:'teaching/land467-layered-model.pdf'},
    {id:'land467-suitability-model',title:'Physical Suitability Map',course:'gis',modelOnly:true,pdf:'teaching/land467-suitability-model.pdf'}
  ]}
];
const teachingStatements={
  land280:{
    paragraphs:[
      'LAND 280 builds on introductory drawing and drafting skills through a series of small landscape design projects. Students study precedents and read the physical and cultural conditions of a site, then use hand sketches, measured drawings, and physical models to test how program, terrain, and circulation shape outdoor space.',
      'Through workshops and desk critiques, students revise their concepts and develop them into site plans, sections, perspectives, and models. The semester culminates in a juried presentation where students explain how their design decisions respond to a particular site.'
    ],
    objectives:[
      'Apply principles of composition such as rhythm, repetition, balance, and proportion.',
      'Use iterative drawings and physical models to study scale, spatial relationships, movement, and topography.',
      'Develop a site-specific proposal and communicate it through hand-drafted plans, sections, and a studio presentation.'
    ],
    photos:[
      'Studio review of the Starboard Community Library proposal',
      'Student presenting drawings and an illuminated model',
      'Moriyama House and Simon and Helen Park studio review',
      'Harbor View Center drawings and terrain model',
      'Hand-drawn Buhl Community Park proposal',
      'Blue building on a contoured site model',
      'Nevada Museum of Art and Hualien Residence boards',
      'Student presenting the Museum of Native Art proposal',
      'Physical terrain model with copper-wire trees',
      'Starboard Community Library plans, sections, and elevations',
      'Hand-drawn site analysis and circulation diagrams',
      'Hand-drawn site plan, sections, and site perspectives',
      'Navy Yards Central Green and Piero a Sieve School boards',
    ]
  },
  gis:{paragraphs:[
    'LAND 467 introduces geographic information systems as a way to investigate landscape conditions and inform design decisions. Students start with a question that matters to a particular site or region, such as where runoff may concentrate, which areas could support pollinator habitat, or how easily people can reach public parks. They select spatial data that address the question and explain how map scale, data quality, and the choice of criteria shape their analysis.',
    'Students use ArcGIS to prepare and compare data layers, measure proximity, reclassify variables, and combine criteria in maps of relative suitability or risk. In the final presentation, they show how the individual maps contribute to the result and explain what it means for planning or design. Physical models provide another way to communicate the analysis by making it possible to see how map layers align and overlap. Students consider what the analysis can support and where site observations or better data would help verify its findings.'
  ]},
  'land467-model1':{pages:1,text:'This model documents a physical approach to presenting geographic information.'},
  'land467-layered-model':{pages:1,text:'Transparent sheets stack thematic information and a street network over a relief model of the Las Vegas Valley.'},
  'land467-suitability-model':{pages:1,text:'A color-coded suitability surface is displayed above transparent layers representing the criteria used in the analysis.'},
  'land467-davis':{pages:1,text:"Davis studies habitat suitability at the Henderson Bird Viewing Preserve. The project uses the conditions around the preserve’s ponds and the proposed ecological corridor to inform a redesigned garden for monarchs and native Mojave Desert pollinators."},
  'land467-mendoza':{pages:1,text:"Mendoza compares vegetation greenness, slope, solar exposure, and proximity to roads and trails in Lahaina. The maps show how terrain, fuel conditions, and human access can inform a wildfire risk assessment."},
  'land467-gonzalez':{pages:1,text:"Gonzalez overlays distance to public parks, bus stops, and bike lanes in East Las Vegas. The analysis identifies seven of 22 parks within areas that meet all three proximity criteria and discusses how limited shade can still affect the trip."},
  'land467-haskell':{pages:1,text:"Haskell combines fuel load, slope, ignition sources, and historical fire hot spots to map relative wildfire risk at Donner Summit. The overlay highlights higher-risk areas in the north and illustrates how the results could help prioritize vegetation management."},
  'land467-flood':{pages:1,text:"McAdorey combines elevation, slope, land cover, rainfall, and proximity to streams in a flood susceptibility analysis of the Las Vegas Valley. The final map compares relative susceptibility across the valley and identifies areas for closer attention in stormwater planning."},
  'land467-tahoe':{pages:1,text:"Antidormi’s photographs show the top, side, and overall views of a physical model for her study of erosion potential around Lake Tahoe."},
  'land467-barboza':{pages:2,text:"Barboza maps the relationship between urban heat and transportation in Las Vegas. The poster compares surface temperature, population density, impervious surfaces, and bus stops. The physical model shows how roads, surface temperature, parks, and other layers align across the study area."},
  'land467-saca':{pages:1,text:"Saca explores where stormwater interventions might be suitable in Las Vegas. The presentation compares mapped factors including precipitation, elevation, slope, and runoff concentration, and shows how the individual suitability layers contribute to a composite map."},
  'land467-smith':{pages:1,text:"Smith’s model presents a mapped area through stacked layers in a framed display. The photograph shows how overlapping layers and changes in color can be read alongside the shape of the mapped area."},
  'land467-arredondo':{pages:2,text:"Arredondo Rendon presents a layered physical map with a color gradient indicating relative priority. Two views show how the mapped area, underlying lines, and changes in color are assembled in the model."},
  'land330-passive-energy':{pages:1,text:"Medina proposes modular shade structures to break up large areas of exposed pavement in Las Vegas. Individual modules can carry fabric shades or solar panels. The design explores whether energy collected by the canopy could power ventilation when nearby shaded areas offer cooler air. A small Arduino prototype links temperature and humidity readings to a relay, illustrating how the system could respond to changing conditions."},
  'land330-towering-structures':{pages:1,text:"Antidormi proposes tall steel canopies with integrated planters for a retail plaza on the Las Vegas Strip. The structures provide shade and could also support lighting or temporary events. A scale model with 3D-printed canopies and sensors for light, temperature and humidity demonstrates how the plaza could be studied. The design considers how shade and planting can support public life in heavily paved commercial districts."},
  'land330-shading-las-vegas':{pages:1,text:"Oregel designs cooling shelters that combine shade, misting and vegetation for places such as bus stops and sidewalks. The model and thermal images show a shaded structure alongside an exposed lot. Different canopy heights allow the concept to be adapted to ventilation and seasonal sun, while desert-adapted plants are proposed for sheltered locations."},
  'land330-pavements-shade':{pages:1,text:"Thomas develops a circular fabric canopy for a turf area and adjacent paving in Downtown Summerlin. The project draws on earlier studies of pavement materials and colors, then compares exposed and shaded conditions using thermal imagery and light measurements. The final design also shows how a partial canopy could shade benches beside a building."},
  'land330-cooler-hardscape':{pages:1,text:"Ortiz compares darker and lighter asphalt to explore how pavement color affects surface temperature. A separate prototype uses an ultrasonic sensor to register passing vehicles or pedestrians and display their distance. The board presents both experiments as ways to examine material choices and sensing technology in public-space design."},
  'land330-intermittent-wetlands':{pages:1,text:"Saca models a dry urban channel that can temporarily retain stormwater after rainfall. A water-level sensor and servo operate a small gate, allowing water to collect in the basin and then drain gradually. The project explores how intermittent water storage and planting might support both stormwater management and localized cooling in an arid climate."},
  'land330-naturalized-wash':{pages:1,text:"Wisner proposes restoring a naturalized wash on a barren former equipment staging lot near the Las Vegas Strip. The design combines runoff-fed planting with a potential wildlife route. The board outlines a prototype for tracking temperature, humidity and animal passage, giving the proposal a way to examine habitat use alongside microclimate."},
  'land330-shade-oasis':{pages:1,text:"Barboza reimagines a bus stop with a planted roof and shaded seating. A thermal camera and display are proposed to make surface-temperature differences visible to riders. The board also explores a conceptual direct-air-capture module. The project uses the transit shelter to consider how waiting conditions and environmental monitoring could be designed together."},
  'land330-parks-heat-safety':{pages:1,text:"Escalante combines planting for shade in an urban park with a prototype restroom occupancy display. Two infrared sensors register movement through the entrance and update an anonymous count on a screen. The project explores how park design could address thermal comfort and communicate occupancy while preserving restroom privacy."},
  'land330-brownfield-renewal':{pages:1,text:"Arredondo Rendon proposes pairing phytoremediation plantings with lighter paving to address soil contamination and surface heat on Las Vegas brownfields. The design calls for monitoring soil pH and oxygen and using thermal images to compare materials. It frames site cleanup and outdoor comfort as connected considerations in returning vacant land to community use."},
  'land330-ground-matters':{pages:2,text:'Ground Matters investigates how different soils and ground covers affect the movement of water through a landscape. The team built a recirculating model with three stages. A soil moisture sensor triggers irrigation in the planted bed. Excess water passes through a retention and filtration section, then infiltrates a permeable surface before returning to the tank. Moisture, flow, and temperature readings make it possible to compare what happens as water moves through each stage. The model gives designers a way to explore how permeable surfaces and irrigation that responds to soil conditions could help manage runoff, sustain planting, and moderate surface heat in arid cities.'},
  'land330-green-roofs':{pages:1,text:'McKayla Smith and Tristan Moore examined whether exposed rooftops in Las Vegas could serve as green infrastructure. Their physical model compared bare roofing with a hydrated planted roof. Thermal images documented surface conditions, and an Arduino soil moisture sensor tracked the growing medium. The final board pairs those observations with an exploded drawing of the roof assembly, from the planting substrate through drainage and waterproofing. The model illustrates how a roof retrofit could reduce surface heat and retain rainfall. Applying the idea to an existing building would require checking whether its structure can support the added load.'},
  'land330-urban-trees':{pages:1,text:'Marie Cassandra Tenorio studied how tree placement could make exposed hardscape more usable during hot weather. The project contrasts a bare concrete setting with a planted alternative that wraps a circular bench around a shade tree. Model photographs, thermal images, and sample sensor readings help illustrate the difference between the two conditions. The proposal extends that comparison to parking lots and outdoor plazas, where the location of shade matters for different reasons. It shows how designers could prioritize seating and pedestrian routes when placing drought-tolerant trees and selecting pavement materials.'},
  foodscape:{pages:16,text:'Magical Foodscape asks how cities can plan for food distribution and support local food businesses during disruptions such as the COVID-19 pandemic. In a 2020 summer workshop, students compared food culture and the built environment in Chengdu, Xi’an, Wuhan, and Shanghai. Their research followed how food reaches consumers, from production and delivery to restaurants and retail, and examined how urban green space could support parts of that network. The team shared proposals through online platforms and public exhibitions and used feedback to refine them. The resulting guidebook brings together maps and planning strategies that connect local food culture with public space and a more resilient food supply.'},
  uhi:{paragraphs:[
    'LAND 330 · Design with Climate examines how landscape design can make outdoor spaces more usable during extreme heat in desert cities. Las Vegas serves as the study setting. Students begin with a condition such as an exposed plaza, an unshaded bus stop, or a paved site that sheds stormwater. They examine how shade, surface materials, vegetation, and water influence that setting, then frame a design question that can be investigated at model scale. The goal is to use observations about local climate to guide specific design decisions.',
    'Students develop a proposal and build a physical model to examine how it might perform. Depending on the question, they compare shaded and exposed surfaces with thermal imagery, use sensors to track light or soil moisture, or observe how water moves through different materials. The final presentation brings together the site analysis, design drawings, model photographs, and observations. Students explain what the model helped them discover, identify what would need to be verified at full scale, and describe how their findings could inform decisions about planting, paving, shade, or stormwater.'
  ]},
  'oyster-shell-wall':{pages:89,text:'This project grew out of a 2024 inter-institutional design workshop involving the Guangzhou Academy of Fine Arts, with Xiwei Shen participating as a Teaching Fellow and faculty advisor. The workshop examined oyster shell walls in coastal southeastern China, particularly in Minnan and Lingnan, and asked how this building tradition could be documented, preserved, and interpreted in contemporary design. The team studied the historical origins of oyster shell construction, how builders arranged shells and passed on their techniques, and what surviving walls reveal about the relationship between fishing communities and their coastal environment. The resulting illustrated booklet brings together maps, historical research, and close-up photographs that show the patterns and textures of shell masonry. By placing those construction details alongside the history of the settlements where they appear, the project shows how a locally available material became part of a shared architectural tradition. It also considers how the craft can inform new designs while retaining its connection to the communities that developed it.'},
  oasis:{pages:13,text:'OASIS is a Spring 2023 LAND 486 design-build project that renovates a courtyard at the UNLV School of Architecture for student use. Students compared the original courtyard plan with existing site conditions and gathered feedback from the campus community as they developed the design. The built project combines drought-tolerant planting with spaces to gather and experience the garden through touch, sight, scent, and taste. Students worked with faculty and campus facilities to construct the courtyard. The project connects site analysis and community engagement with the practical choices that determine how a public space can be built and used in a desert climate.'},
  'bombay-beach':{pages:12,text:'This is a Spring 2025 LAND 486 capstone project that explores how Bombay Beach could reclaim its waterfront as public space while responding to airborne dust, strong winds, and degraded water quality at the Salton Sea. Dawn Castro traced the town’s development as a resort community and studied how a single access road limited movement between the town and the shoreline. A physical study model helped test alternative routes and points of entry before they were brought together in a waterfront master plan. The proposal uses reshaped terrain to create more sheltered outdoor spaces and links paths through the remains of the former resort with places to learn about the changing shoreline. It also considers how renewed public access could support local activity and businesses. The project brings environmental repair, public access, and the history of the community into one plan for a waterfront that continues to change.'},
  'humane-practicality':{pages:16,text:'This is a Spring 2025 LAND 486 capstone project that reimagines the eastern portion of Perris Hill Park in San Bernardino as a public place that serves nearby residents and people experiencing homelessness. Drawing on his experience living in the area, Carlos Holguin examined barriers to park access, including gaps in pedestrian connections, concerns about safety, and limited access to housing and other services. The proposal connects the park to surrounding neighborhoods and amenities through a trail network and places public gathering areas alongside housing and support facilities. Landscape screening gives residents privacy, while food preparation and dining areas, garden beds, and transportation resources address everyday needs. A material recovery initiative explores how salvaged materials could be reused in housing and park amenities. The project’s contribution is to consider how safe circulation, access to public space, and support services can be designed together on a historically important site.'},
  campusfight:{pages:14,text:'The S4 expressway splits the Minhang campus into eastern and western districts, with only four underpasses connecting them. The studio asked how these crossings could serve everyday campus life and how students and staff could help shape their redesign. Students surveyed the underpasses, documented conflicts among pedestrians, cyclists, and vehicles, and overlaid 24-hour activity maps with the locations of dormitories, teaching buildings, and other campus facilities. They used these observations to identify gathering points and propose routes connecting them across the highway. The proposals also considered how public art could give the underpasses a distinct identity and how the waterfront could support habitat. The team posted design ideas at an underpass, collected feedback from people passing through, and proposed a digital platform for continued participation. The final guidebook brought together the mapping, design strategies, and ways to participate. It shows how a campus divided by infrastructure can be planned around the people who use it every day.'},
  'plant-to-plants':{pages:15,text:'How can an abandoned power plant on Xishan Island, Suzhou, become a public landscape while retaining its industrial character? The studio investigated three practical questions: where daylight could reach indoor planting areas, how runoff could be collected and reused, and how changes to soil and grading could support planting and public access. Students used drone imagery to model the terrain and compare drainage before and after the proposed grading. They mapped connections to nearby villages and considered where residents and visitors of different ages could walk, gather, and learn about plants. The resulting proposal reuses the power plant for indoor gardens, exhibitions, and gathering spaces, and connects it to an outdoor park. New wall openings bring daylight inside, roof runoff supplies planting areas, and rain gardens and permeable paving promote infiltration. The project shows how field data can guide the reuse of industrial sites and how an existing building can support public life and help manage water across the surrounding landscape.'},
  'observing-wind':{pages:15,text:'This project was developed through a 2025 inter-institutional design workshop involving the Guangzhou Academy of Fine Arts, with Xiwei Shen participating as a Teaching Fellow and faculty advisor. The workshop asked how rural settlements in Guangzhou’s Panyu District could adapt to urbanization while retaining the landscapes and everyday practices that distinguish them. Students compared four settlement types through field surveys, GIS mapping, and discussions with residents. They traced how waterways, farmland, hills, and historic building patterns shape circulation and shared space, then developed strategies for each settlement, including reconnecting public spaces and adapting traditional landscape features to current needs. The final guidebook puts these proposals alongside the maps and field observations that informed them. It gives residents and practitioners a basis for discussing what to preserve, what to adapt, and how design priorities can differ from one village to the next.'}
};
const teachingCertificates={
  foodscape:'foodscape-certificate.pdf',
  'oyster-shell-wall':'oyster-shell-wall-certificate.png',
  campusfight:'campus-fight-certificate.pdf',
  'plant-to-plants':'plant-to-plants-certificate.pdf',
  'observing-wind':'observing-wind-certificate.pdf',
  oasis:'oasis-certificate.pdf',
  'bombay-beach':'bombay-beach-certificate.pdf',
  'humane-practicality':'humane-practicality-certificate.pdf'
};
function portfolioCard({id,title,credit,pdf,coverPage=1,coverImage,centerCover},section='teaching'){
    const href='#'+section+'/'+id;
    const certificate=section==='teaching'&&!pdf&&!data.projects[id]&&teachingCertificates[id];
    const image=coverImage || (pdf ? pdf.replace(/\.pdf$/,'-page-'+String(coverPage).padStart(2,'0')+'.jpg') : data.projects[id]?.image || (certificate && 'teaching/'+certificate.replace(/\.pdf$/,'.png')));
    const cover=image ? '<img loading="lazy" src="'+image+'" alt="'+(certificate?'Award certificate':'')+'">' : '';
    const thumbnail=image
      ? '<span class="teaching-thumb'+(certificate?' certificate-thumb':'')+(centerCover?' cover-centered':'')+'">'+
        (centerCover?'<span class="cover-mat">'+cover+'</span>':cover)+'</span>'
      : '<span class="teaching-thumb shell-thumb" aria-hidden="true"></span>';
    return '<article class="paper-card teaching-card"><h3><a href="'+href+'">'+title+'</a></h3>'+thumbnail+(credit?'<p>'+credit+'</p>':'')+'</article>';
}
function teachingProjectGroups(){
  const projects=teachingGroups.flatMap(group=>group.projects);
  const awardYear=project=>Number(project.credit?.match(/^\d{4}/)?.[0]??0);
  const awarded=projects.filter(project=>!project.studio&&!project.elective&&!project.course).sort((a,b)=>awardYear(b)-awardYear(a));
  const courses=projects.filter(project=>project.studio||project.elective);
  return block('Studio | Selected Award-Winning Student Projects','<div class="paper-grid">'+awarded.map(project=>portfolioCard(project)).join('')+'</div>')+
    block('Courses | Student Final Presentations','<div class="paper-grid">'+courses.map(project=>portfolioCard(project)).join('')+'</div>');
}
function teachingProjectSlides(project){
  const {pages,photos}=teachingStatements[project.id]??{};
  if(photos)return photos.map((alt,index)=>{
    const src='teaching/'+project.id+'-photo-'+String(index+1).padStart(2,'0')+'.jpg';
    return {src,full:src,alt,project,page:index+1};
  });
  return portfolioPdfSlides(project,pages);
}
function portfolioPdfSlides(project,pages){
  if(!project.pdf || !pages)return [];
  const prefix=project.pdf.replace(/\.pdf$/,'-page-');
  return Array.from({length:pages},(_,index)=>{
    const path=prefix+String(index+1).padStart(2,'0');
    return {src:path+'.jpg',full:project.course==='uhi' ? path+'-full.jpg' : path+'.jpg',project,page:index+1};
  });
}
function studentSlideCaption(project){
  const attribution=project.course==='gis' ? 'Author' : 'Design Team';
  return '<h3>'+escapePaperText(project.title)+'</h3>'+(project.credit?'<p><strong>'+attribution+':</strong> '+escapePaperText(project.credit)+'</p>':'')+
    '<p>'+escapePaperText(teachingStatements[project.id].text)+'</p><a href="'+project.pdf+'" download>Download Project PDF</a>';
}
function projectSlideReader(title,slides,caption,sectionId='project-document'){
  const thumbnails='<div class="project-thumbnails" role="group" aria-label="Page thumbnails">'+slides.map(({src},index)=>{
    const page=index+1;
    return '<button type="button" data-page="'+page+'" aria-label="Go to page '+page+'"><img loading="lazy" src="'+src+'" alt=""></button>';
  }).join('')+'</div>';
  return block(title,'<div class="project-reader" tabindex="0" role="region" aria-label="Project document reader"><div class="project-mat"><button class="project-side" type="button" data-prev aria-label="Previous page">‹</button><img src="'+slides[0].src+'" alt="Project PDF page 1"><button class="project-side" type="button" data-next aria-label="Next page">›</button></div>'+thumbnails+'<div class="project-reader-bar"><button type="button" data-prev aria-label="Previous page">←</button><span aria-live="polite">1 / '+slides.length+'</span><button type="button" data-next aria-label="Next page">→</button><button type="button" data-expand>Full Screen</button></div>'+caption+'</div><dialog class="project-screen" aria-label="Full-screen project document"></dialog>',sectionId);
}
function renderTeachingProject(id){
  const group=teachingGroups.find(item=>item.projects.some(project=>project.id===id));
  if(!group)return false;
  const project=group.projects.find(item=>item.id===id);
  const existing=data.projects[id];
  const statement=teachingStatements[id];
  const objectives=statement?.objectives?.map(objective=>'<li>'+escapePaperText(objective)+'</li>').join('') ?? (id==='gis'
    ? '<li>Frame a landscape design or planning question and select spatial datasets that address it.</li><li>Apply proximity analysis, reclassification, and overlay to compare site conditions.</li><li>Communicate the workflow, findings, and limitations through maps, presentation boards, and physical models.</li>'
    : '<li>Explain how shade, surface materials, vegetation, and water shape outdoor microclimates.</li><li>Compare existing and proposed conditions using physical models, thermal imagery, or sensor measurements.</li><li>Use the evidence to make and communicate site-specific design decisions about materials, planting, shade, and stormwater.</li>');
  const detail=statement?.paragraphs ? block('Course Description',statement.paragraphs.map(paragraph=>'<p>'+escapePaperText(paragraph)+'</p>').join('')+'<p><strong>Learning Objectives</strong></p><ul>'+objectives+'</ul>','course-description') : statement ? block('Project Statement','<p>'+statement.text+'</p>','project-statement') : existing ? block('Project Statement',existing.body,'project-statement') : '';
  const certificate=teachingCertificates[id];
  const certificateImage=certificate?.replace(/\.pdf$/,'.png');
  const award=certificate ? '<figure class="teaching-certificate'+(id==='foodscape'?' framed-certificate':'')+'"><a href="teaching/'+certificate+'" target="_blank" rel="noopener" data-enlarge-certificate aria-label="Enlarge award certificate"><img src="teaching/'+certificateImage+'" alt="Award certificate"></a></figure>' : '';
  const certificateDialog=certificate ? '<dialog class="certificate-dialog" aria-label="Enlarged award certificate"><form method="dialog"><button type="submit">Close</button></form><img src="teaching/'+certificateImage+'" alt="Award certificate" loading="lazy"></dialog>' : '';
  const download=project.pdf ? '<div class="paper-actions"><a href="'+project.pdf+'" download>Download PDF</a></div>' : '';
  const channel=project.channel ? block('YouTube Channel','<a class="channel-preview" href="'+escapePaperText(project.channel)+'" target="_blank" rel="noopener"><span class="channel-crop"><img src="teaching/land467-youtube.jpg" width="1243" height="1085" alt="GIS UNLV YouTube channel and its LAND 467 videos" loading="lazy"></span></a><div class="paper-actions"><a href="'+escapePaperText(project.channel)+'" target="_blank" rel="noopener">Visit GIS UNLV on YouTube</a></div>','course-channel') : '';
  const related=group.projects.filter(item=>item.course===id);
  const studentSlides=related.length>0;
  const slides=studentSlides ? related.flatMap(teachingProjectSlides) : teachingProjectSlides(project);
  if(id==='gis'){
    const isModel=slide=>slide.project.modelOnly || slide.page>1;
    slides.sort((a,b)=>Number(Boolean(isModel(a)))-Number(Boolean(isModel(b))));
  }
  const caption=studentSlides ? '<div class="student-slide-caption" aria-live="polite">'+studentSlideCaption(slides[0].project)+'</div>' : '';
  const preview=slides.length ? projectSlideReader(studentSlides||statement?.photos?'Student Project Slides':'Project Slides',slides,caption) : '';
  const advisor=project.role??group.role;
  const advisorPosition=group.advisorPosition;
  const role=advisor ? '<p><strong class="project-credit-label">'+advisor+':</strong> Xiwei Shen'+(advisorPosition?', '+advisorPosition:'')+'</p>' : '';
  const credit=project.awardUrl ? '<a href="'+escapePaperText(project.awardUrl)+'" target="_blank" rel="noopener">'+project.credit+'</a>' : project.credit;
  const students=project.students ? '<p><strong class="project-credit-label">Design Team:</strong> '+escapePaperText(project.students)+'</p>' : '';
  const affiliation=group.school ? '<p><strong class="project-credit-label">Affiliation:</strong> '+group.school+'</p>' : '';
  const documentation=id==='uhi' ? block('In the Classroom',
    '<video controls playsinline preload="metadata" aria-label="LAND 330 classroom video" src="teaching/land330-class.mp4"><a href="teaching/land330-class.mp4">Open classroom video</a></video>'+
    '<div class="course-photos">'+['Students gathered behind an experimental landscape model','Students examining a planted model with sensors','Students working with electronics at a studio table','Student assembling a microcontroller circuit'].map((alt,index)=>{
      const src='teaching/land330-class-'+(index+1)+'.jpg';
      return '<a href="'+src+'" target="_blank" rel="noopener"><img src="'+src+'" alt="'+alt+'" loading="lazy"></a>';
    }).join('')+'</div>','course-documentation') : '';
  const backHref=project.course ? '#teaching/'+project.course : '#teaching';
  const semester=project.course==='uhi' ? '<p>LAND 330 · Design with Climate</p>' : '';
  app.innerHTML='<article class="page paper-page teaching-project-page"><div class="teaching-project-header"><div><a class="back" href="'+backHref+'">Go Back</a><h1>'+project.title+'</h1>'+
    semester+(credit?'<p>'+credit+'</p>':'')+students+affiliation+role+download+'</div>'+award+'</div>'+detail+preview+documentation+channel+certificateDialog+'</article>';
  document.title=project.title+' | Xiwei Shen';
  if(certificate)alignTeachingCertificate();
  if(slides.length)bindProjectReader(slides);
  return true;
}
function alignTeachingCertificate(){
  const nav=document.querySelector('body > header > nav');
  const first=nav?.firstElementChild;
  const last=nav?.lastElementChild;
  if(!first || !last)return;
  const header=app.querySelector('.teaching-project-header');
  function align(){
    const width=last.getBoundingClientRect().right-first.getBoundingClientRect().left;
    header.style.setProperty('--certificate-column',width+'px');
  }
  align();
  teachingHeaderObserver=new ResizeObserver(align);
  teachingHeaderObserver.observe(nav);
}
function bindProjectReader(slides,section=app){
  const total=slides.length;
  const reader=section?.querySelector('.project-reader');
  const image=reader?.querySelector('img');
  if(!image)return;
  const screen=section.querySelector('.project-screen');
  const container=reader.parentElement;
  const previous=reader.querySelectorAll('[data-prev]');
  const next=reader.querySelectorAll('[data-next]');
  const mat=reader.querySelector('.project-mat');
  const expand=reader.querySelector('[data-expand]');
  const count=reader.querySelector('[aria-live]');
  const strip=reader.querySelector('.project-thumbnails');
  const caption=reader.querySelector('.student-slide-caption');
  const slideCaption=reader.querySelector('.project-slide-caption');
  let captionProject=slides[0].project;
  const previews=[...strip.querySelectorAll('button')];
  let page=1;
  function display(number){
    page=Math.max(1,Math.min(total,number));
    const slide=slides[page-1];
    image.src=screen.open ? slide.full : slide.src;
    image.alt=slide.alt??(slide.project.title+' — page '+slide.page);
    if(slideCaption)slideCaption.textContent=slide.project.slideCaptions[slide.page-1];
    if(caption && captionProject!==slide.project){
      caption.innerHTML=studentSlideCaption(slide.project);
      captionProject=slide.project;
    }
    count.textContent=page+' / '+total;
    previous.forEach(button=>button.disabled=page===1);
    next.forEach(button=>button.disabled=page===total);
    previews.forEach((button,index)=>button.setAttribute('aria-current',index+1===page?'page':'false'));
    const visibleNext=previews[Math.min(page,total-1)];
    const stripBounds=strip.getBoundingClientRect();
    const nextBounds=visibleNext.getBoundingClientRect();
    const activeBounds=previews[page-1].getBoundingClientRect();
    if(activeBounds.left<stripBounds.left)strip.scrollLeft+=activeBounds.left-stripBounds.left-6;
    else if(nextBounds.right>stripBounds.right)strip.scrollLeft+=nextBounds.right-stripBounds.right+6;
  }
  previews.forEach((button,index)=>button.addEventListener('click',()=>display(index+1)));
  previous.forEach(button=>button.addEventListener('click',()=>display(page-1)));
  next.forEach(button=>button.addEventListener('click',()=>display(page+1)));
  let swipe;
  mat.addEventListener('pointerdown',event=>{
    if(event.isPrimary && event.pointerType==='touch' && !event.target.closest('button')){
      swipe={id:event.pointerId,x:event.clientX,y:event.clientY};
    }
  });
  mat.addEventListener('pointercancel',()=>{swipe=undefined});
  mat.addEventListener('pointerup',event=>{
    if(swipe?.id!==event.pointerId)return;
    const dx=event.clientX-swipe.x;
    const dy=event.clientY-swipe.y;
    swipe=undefined;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5)display(page+(dx<0?1:-1));
  });
  reader.addEventListener('keydown',event=>{
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight')return;
    event.preventDefault();
    display(page+(event.key==='ArrowLeft'?-1:1));
  });
  expand.addEventListener('click',()=>{
    if(screen.open){screen.close();return;}
    screen.append(reader);
    screen.showModal();
    display(page);
    reader.requestFullscreen?.().catch(()=>{});
    expand.textContent='Exit Full Screen';
    expand.focus();
  });
  reader.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement && screen.open)screen.close();
  });
  screen.addEventListener('close',()=>{
    if(document.fullscreenElement===reader)document.exitFullscreen().catch(()=>{});
    container.insertBefore(reader,screen);
    display(page);
    expand.textContent='Full Screen';
    expand.focus();
  });
  display(1);
}
function citationParts(citation){
  return citation.match(/<\/span>(.*?)\s*<strong>((?:(?!<\/strong>).)*?)<\/strong>\s*((?:<em>).*?)<\/p>/s);
}
function paperActions(id){
  const pdf=data.paperPdfs[id];
  return pdf ? '<div class="paper-actions"><a href="'+pdf+'" download>Download PDF</a></div>' : '';
}
function paperGrid(ids){
  return '<div class="paper-grid">'+ids.map(id=>{
    const citation=data.papers[id];
    const parts=citationParts(citation);
    const title=parts && (Object.hasOwn(data.paperDetails,id) ? '<a href="#paper/'+id+'">'+parts[2]+'</a>' : parts[2]);
    const details=parts ? '<h3>'+title+'</h3><p>'+parts[1]+'</p><p>'+parts[3]+'</p>' : citation;
    return '<article class="paper-card">'+details+(paperActions(id)||'<div></div>')+'</article>';
  }).join('')+'</div>';
}
function escapePaperText(text){
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function renderPaper(id){
  const [,authors,title,journal]=citationParts(data.papers[id]);
  const {abstract,keywords}=data.paperDetails[id];
  const pdf=data.paperPdfs[id];
  const theme=data.themes.find(item=>item.papers.includes(Number(id)));
  const abstractText=abstract ? '<p>'+escapePaperText(abstract)+'</p>' : '';
  const keywordText=keywords.length ? '<p class="paper-keywords"><strong>Keywords</strong> '+keywords.map(escapePaperText).join(' · ')+'</p>' : '';
  app.innerHTML='<article class="page paper-page"><a class="back" href="#'+theme.id+'">Go Back</a><h1>'+title+'</h1><p>'+authors+'</p><p>'+journal+'</p>'+paperActions(id)+
    (abstractText ? block('Abstract',abstractText+keywordText,'abstract') : keywordText)+
    block('Full text','<iframe class="paper-preview" src="'+pdf+'" title="Full-text PDF preview" loading="lazy"></iframe><p><a href="'+pdf+'" target="_blank" rel="noopener">Open PDF in a new tab</a></p>','full-text')+'</article>';
  document.title=title.replaceAll('&amp;','&')+' | Xiwei Shen';
}
const restorationChapters=[
  ['Plant Properties Test- Brownfield Remediation','From soil samples to a planting plan','We collect and test soil samples to build a site profile, then quantify plant traits such as soil tolerance, mature height and spread. Matching the two profiles guides species selection and layout for an evidence-based planting design.','Radar overlay · site conditions and plant tolerances'],
  ['Plant Properties Test – Air Pollution','Plant VOC removal over time','Short- and long-term chamber experiments compare how plants affect VOC concentrations and how those effects change over time. The findings guide species selection and placement in green infrastructure.','Controlled chambers · comparison of VOC trends'],
  ['Green Infrastructure Design based on Plant Properties','From lab results to green-wall design','VOC tests from the preceding laboratory study inform plant selection. The design balances each species’ VOC removal performance with the available planting budget to decide which plants to use and where to place or replace them on the green wall.','Species mapping · model-based green-wall replacement'],
  ['AI + Evidence-Based Planting Design','Co-designing with soil and air-quality evidence','This design concept combines soil analysis and air-quality experiments with an interactive AI interface. Designers and clients can explore plant palettes together and preview planting plans informed by site conditions, plant performance and community priorities.','AI-assisted co-design · ecological restoration and community design']
];
const arPlantingScenarios=[
  {site:['Low basin','Moist loam','Sheltered'],plants:['Sedge','Blue flag iris','Red-twig dogwood'],colors:['#a6bc72','#aaa2df','#cf826f'],heights:[32,53,98]},
  {site:['Exposed slope','Dry, gravelly soil','Wind-exposed'],plants:['Blue grama','Yarrow','Rabbitbrush'],colors:['#95b5aa','#eadca5','#daaa58'],heights:[28,48,82]},
  {site:['Street edge','Compacted soil','Roadside exposure'],plants:['Little bluestem','Black-eyed Susan','Fragrant sumac'],colors:['#a1b6cb','#e4b95c','#c98266'],heights:[51,43,77]}
];
function pixelLab(){
  return '<section class="pixel-lab" aria-label="Ecological restoration research in four scenes" hidden><div class="weather-panel restoration-panel"><h2 class="weather-heading restoration-heading"></h2><section class="weather-stats"><h2 class="restoration-claim"></h2><p class="restoration-key"></p></section><figure class="weather-cutaway"><canvas class="restoration-detail" width="432" height="282" role="img" aria-label="Redrawn research detail"></canvas><figcaption class="restoration-caption"></figcaption></figure></div><div class="pixel-display"><canvas class="pixel-stage" width="1440" height="726" role="img" aria-label="Landscape research animation"></canvas></div></section>';
}
const plantingComparison=typeof Image==='undefined'?null:new Image();


function drawPixelLab(ctx,scene,tick,detailOnly=false,birdProgress=tick/83,brownfieldStage=null,birdWatching=false){
  const width=480,height=242;
  ctx.setTransform(3,0,0,3,0,0);
  const phase=Math.min(1,tick/83);
  const motion=reduceMotion.matches?0:phase;
  const enteringLab=(scene===0&&phase>=.5)||(scene===1&&phase<.5);
  const travel=enteringLab
    ?phase+.48*Math.sin(phase*Math.PI*2)/(Math.PI*2)-.28*Math.sin(phase*Math.PI*4)/(Math.PI*4)
    :phase+.76*Math.sin(phase*Math.PI*2)/(Math.PI*2);
  const camera=scene*148+3+148*travel;
  const greens=['#315c4b','#478067','#609975','#79b08a','#b2cf91'];
  const ice='#8bd8cc', amber='#edaf73';
  const random=n=>((n*73+31)%101)/101;
  function polygon(points,color){
    ctx.beginPath();
    points.forEach(([x,y],index)=>index?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }
  function line(points,color,size=1){
    ctx.beginPath();
    points.forEach(([x,y],index)=>index?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.strokeStyle=color;
    ctx.lineWidth=size;
    ctx.stroke();
  }
  function dot(x,y,color,size=1){
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(x,y,size*.57,0,Math.PI*2);
    ctx.fill();
  }
  function drawDetail(){
    if(scene===3){
      const progress=reduceMotion.matches?.85:Math.min(.999,Math.max(0,(tick/83-.14)/.72));
      const sequence=progress*arPlantingScenarios.length;
      const index=Math.floor(sequence);
      const {site,colors,heights}=arPlantingScenarios[index];
      const reveal=reduceMotion.matches?1:Math.min(1,.25+(sequence-index)*3);
      ctx.save();
      ctx.textAlign='center';
      ctx.font='600 8px Lato,system-ui';
      ctx.fillStyle='#edf0da';
      ctx.fillText(site[0],72,11);
      ctx.font='400 5.5px Lato,system-ui';
      ctx.fillText(site.slice(1).join(' · '),72,20);
      ctx.beginPath();
      ctx.arc(72,58,32,0,Math.PI*2);
      ctx.fillStyle='#20382e';
      ctx.fill();
      ctx.strokeStyle='#c1d6ad';
      ctx.lineWidth=1.5;
      ctx.stroke();
      ctx.clip();
      ctx.translate(36,25.5);
      ctx.scale(.5,.5);
      polygon([[15,69],[114,56],[133,70],[33,85]],'#5e7356');
      polygon([[15,69],[33,85],[33,88],[15,72]],'#3a5145');
      polygon([[33,85],[133,70],[133,73],[33,88]],'#3a5145');
      for(let i=0;i<6;i++){
        const type=i%3,x=30+i*15+Math.sin(index+i)*4,y=76-i*1.7;
        const top=y-heights[type]*.35*reveal;
        line([[x,y],[x,top]],'#9cb097',1.15);
        for(const side of [-1,1])dot(x+side*2.6,top+side*1.2,colors[type],3+type);
      }
      ctx.restore();
      return;
    }
    const cx=72,cy=47,r=scene===0?32:42;
    ctx.save();
    if(scene===0&&brownfieldStage>=.6){
      ctx.fillStyle='#20382e';
      ctx.fillRect(0,0,144,94);
      if(plantingComparison?.complete&&plantingComparison.naturalWidth){
        const cropWidth=427,cropHeight=344, imageWidth=117,imageHeight=94,left=13.5;
        const mix=Math.max(0,Math.min(1,tick/83));
        ctx.filter='saturate(0.58) sepia(0.12) brightness(0.82)';
        ctx.drawImage(plantingComparison,65,30,cropWidth,cropHeight,left,0,imageWidth,imageHeight);
        const columns=15,rows=12;
        for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
          const order=(col/columns)*.33+random(row*columns+col)*.43;
          const t=Math.max(0,Math.min(1,(mix-order)/.22));
          if(!t)continue;
          ctx.globalAlpha=t*t*(3-2*t);
          ctx.drawImage(plantingComparison,504+col*cropWidth/columns,30+row*cropHeight/rows,
            cropWidth/columns,cropHeight/rows,left+col*imageWidth/columns,row*imageHeight/rows,
            imageWidth/columns+.15,imageHeight/rows+.15);
        }
        ctx.filter='none';
        ctx.globalAlpha=1;
        ctx.fillStyle='#28493830';
        ctx.fillRect(left,0,imageWidth,imageHeight);
      }
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.fillStyle='#20382e';
    ctx.fill();
    ctx.strokeStyle='#c1d6ad';
    ctx.lineWidth=1.5;
    ctx.stroke();
    ctx.clip();
    for(let grid=-45;grid<=45;grid+=9){
      line([[cx+grid,cy-r],[cx+grid,cy+r]],'#98be9a26',.6);
      line([[cx-r,cy+grid],[cx+r,cy+grid]],'#98be9a26',.6);
    }
    if(scene===0){
      const vertex=(i,size)=>[cx+Math.sin(i*Math.PI*.4)*25*size,cy-Math.cos(i*Math.PI*.4)*25*size];
      for(const level of [.33,.66,1]){
        const ring=Array.from({length:5},(_,i)=>vertex(i,level));
        line([...ring,ring[0]],'#91ad8c',.7);
      }
      for(let i=0;i<5;i++)line([[cx,cy],vertex(i,1)],'#91ad8c',.6);
      const ease=start=>{
        const t=Math.max(0,Math.min(1,(brownfieldStage-start)/.2));
        return t*t*(3-2*t);
      };
      const overlayMix=ease(.4);
      ctx.save();
      const soilValues=brownfieldStage<.2?[.56,.56,.56,.56,.56]:[6.98/14,1,.75,.75,.5];
      const soilPoints=soilValues.map((v,i)=>vertex(i,v));
      ctx.globalAlpha=reduceMotion.matches?.9:.63+.36*Math.cos(tick/83*Math.PI*2);
      polygon(soilPoints,'#bd865f85');
      line([...soilPoints,soilPoints[0]],'#d7a47b',.9);
      ctx.globalAlpha=overlayMix*(.86+.14*Math.cos(brownfieldStage*110));
      polygon([.72,.68,.57,.86,.71].map((v,i)=>vertex(i,v*overlayMix)),'#a8ce9d8f');
      ctx.restore();
    }else if(scene===2){
      for(let panel=0;panel<3;panel++)for(let col=0;col<4;col++)for(let row=0;row<5;row++){
        const x=cx-35+panel*25+col*5.5,y=cy-20+row*9;
        const color=panel>0&&(row*3+col+panel)%5<panel?amber:greens[(col+row*3)%5];
        ctx.globalAlpha=reduceMotion.matches?1:.76+.24*Math.cos(tick/83*Math.PI*2-panel*.8-col*.33-row*.5);
        polygon([[x-2.7,y],[x-1.4,y-3],[x+2,y-3],[x+3,y],[x+1.8,y+3],[x-1.4,y+3]],color);
      }
      ctx.globalAlpha=1;
      for(const offset of [-16,9])line([[cx+offset,cy+24],[cx+offset+6,cy+24]],ice,.9);
    }else if(scene===1){
      line([[cx-32,cy-20],[cx-32,cy+24],[cx+34,cy+24]],'#b6c7a5',.8);
      for(let band=0;band<6;band++)polygon([[cx-31+band*11,cy-20],[cx-26+band*11,cy-20],[cx-26+band*11,cy+23],[cx-31+band*11,cy+23]],'#9fbf9625');
      const colors=[ice,amber,'#c5d28c','#a2a1cc','#87b49a'];
      const sequence=Math.max(0,Math.min(4.999,tick/83*colors.length));
      const beat=[0,0,-1,-5,3,1,0,0];
      const current=reduceMotion.matches?colors.length-1:Math.floor(sequence);
      for(let index=0;index<=current;index++){
        const progress=reduceMotion.matches?1:Math.min(1,sequence-index);
        const length=Math.min(38,2+Math.floor(progress*44));
        const points=Array.from({length},(_,i)=>[
          cx-31+i*1.72,
          cy-17+index*1.5+i*(.76-index*.084)+beat[(i+index*2)%beat.length]*(1-index*.1)
        ]);
        ctx.globalAlpha=index<current?.8:1;
        line(points,colors[index],1.3);
        if(index===current&&progress<1)dot(...points[points.length-1],colors[index],2);
      }
      ctx.globalAlpha=1;
    }
    ctx.restore();
    if(scene===0){
      ctx.save();
      ctx.fillStyle='#f2f1db';
      ctx.font='600 5.8px Lato,system-ui';
      ctx.textAlign='center';
      for(const [name,value,x,y] of [['pH','6.98',72,10],['Salinity','4',122,37],['Drought','3',102,88],['Nutrients','3',42,88],['Pollution','2',21,37]]){
        ctx.fillText(brownfieldStage>=.2?name+'='+value:name,x,y);
      }
      ctx.restore();
    }
  }
  if(detailOnly){
    ctx.clearRect(0,0,144,94);
    drawDetail();
    return;
  }
  ctx.fillStyle='#0b1a18';
  ctx.fillRect(0,0,width,height);
  for(let band=0;band<52;band++){
    ctx.fillStyle='rgba(86,149,112,'+(.005+band*.0009)+')';
    ctx.fillRect(0,band*3,width,3);
  }
  for(let layer=0;layer<3;layer++){
    const ridge=Array.from({length:31},(_,i)=>{
      const px=i*18;
      const drift=camera*(.11+layer*.035);
      const py=73+layer*15+9*Math.sin((px+drift)/49)+14*Math.sin((px+drift)/113+layer);
      return [px,py];
    });
    polygon([...ridge,[width,height],[0,height]],['#152b25','#1a342c','#223d33'][layer]);
  }
  for(let i=0;i<90;i++){
    const px=random(i*7+1)*width;
    const py=random(i*13+2)*83;
    dot(px,py,i%8?'#65918355':'#bfce9988',i%13?1:2);
  }
  const project=(x,z,y=0)=>[width*.64+(x-camera)*1.86-z*.71,91+z*.79-y*1.58+x*.026];
  function surface(x,z,w,d,y,color){
    polygon([project(x,z,y),project(x+w,z,y),project(x+w,z+d,y),project(x,z+d,y)],color);
  }
  function solid(x,z,w,d,y,h,colors){
    polygon([project(x,z+d,y+h),project(x+w,z+d,y+h),project(x+w,z+d,y),project(x,z+d,y)],colors[1]);
    polygon([project(x+w,z,y+h),project(x+w,z+d,y+h),project(x+w,z+d,y),project(x+w,z,y)],colors[2]);
    surface(x,z,w,d,y+h,colors[0]);
  }
  function tree(x,z,size,seed,elevation=0,palette=greens){
    const [px,py]=project(x,z,elevation);
    line([[px,py],[px+1,py-size*1.05]],'#9f805d',Math.max(1,size*.13));
    for(let leaf=0;leaf<15;leaf++){
      const a=(leaf/15)*Math.PI*2;
      const r=size*(.23+random(seed+leaf)*.36);
      const lx=px+Math.cos(a)*r;
      const ly=py-size*.85+Math.sin(a)*r*.8;
      ctx.beginPath();
      const leafScale=palette===greens?1:Math.min(1.15,.45+size/25);
      ctx.ellipse(lx,ly,4.5*leafScale,2.8*leafScale,a,0,Math.PI*2);
      ctx.fillStyle=palette[(leaf+seed)%palette.length];
      ctx.fill();
      if(seed%4===0&&leaf%3===0)dot(lx+1,ly-3,'#e6c99e',2);
    }
  }
  solid(-148,6,1036,106,-19,19,['#355645','#634e40','#523e35']);
  for(let layer=1;layer<4;layer++){
    line([project(-148,112,-layer*5),project(888,112,-layer*5)],layer%2?'#8f695044':'#392c2c99',1.5);
  }
  surface(-148,92,1036,12,.15,'#9fa88a');
  for(let x=-141;x<888;x+=9){
    line([project(x,92,.3),project(x,104,.3)],'#465c4c60');
  }
  for(let i=0;i<220;i++){
    const x=i*4-71,z=10+random(i*3)*79;
    const [px,py]=project(x,z);
    dot(px,py,i%4?'#8ea57963':'#b8b68b9a',1+i%2);
  }
  for(let district=-1;district<=4;district++){
    const area=[0,2,1,3][(district+4)%4];
    const base=district*148;
    const center=project(base+72,55);
    if(center[0]<-170||center[0]>width+170)continue;
    const active=district===scene;
    const clock=active?motion:.45;
    surface(base+3,14,140,71,.3,['#806749','#4a6f50','#627d66','#466864','#536d4f'][area]);
    for(let k=0;k<9;k++)line([project(base+6+k*16,14,.6),project(base+6+k*16,85,.6)],'#b3c09b29');
    if(area===0){
      const soil=8.5;
      const stage=reduceMotion.matches?.8:active?(brownfieldStage??clock):clock;
      solid(base+16,25,93,41,.5,8,['#957658','#765541','#56473a']);
      const soilTones=['#64503b','#755940','#836448','#a2835d','#b69a71'];
      for(let clod=0;clod<220;clod++){
        const x=base+18+random(clod*17.37)*89;
        const z=27+random(clod*7.91)*37;
        const [sx,sy]=project(x,z,soil);
        const size=.35+random(clod*3.73)*1.35;
        polygon([[sx-size,sy],[sx-size*.3,sy-size*.57],[sx+size*.64,sy-size*.38],[sx+size,sy+size*.2],[sx,sy+size*.44]],soilTones[clod%soilTones.length]);
      }
      for(const depth of [2.6,5.2]){
        const seam=Array.from({length:25},(_,i)=>project(base+16+i*93/24,66,depth+(random(i*3.17+depth)-.5)*.95));
        line(seam,'#ddbb844a',.65);
      }
      const samples=[[34,36],[61,47],[91,37]];
      if(active&&stage>=.025&&stage<.2)for(const [x,z] of samples){
        const [px,py]=project(base+x,z,soil);
        dot(px,py,'#e3b786',5);
        dot(px,py,'#4e392d',3);
        line([[px-2,py],[px-2,py-17]],'#c3b293',.85);
        polygon([[px-2,py-17],[px+7,py-14],[px-2,py-11]],'#e55250');
        const delay=x===34?0:x===61?.09:.18;
        const progress=Math.max(0,Math.min(1,((stage-.025)/.175-delay)/.82));
        const digging=progress<.65;
        const stroke=digging?progress/.65:0;
        const removed=Math.min(1,Math.max(0,(stroke-.35)/.35));
        const depth=digging?2+5.6*removed:7.6;
        polygon([[px-5,py+2],[px+5,py+2],[px+3,py+depth+2],[px-3,py+depth+2]],'#48362b');
        if(progress>0&&progress<1){
          if(digging){
            const bladeY=py+depth-5*(1-Math.sin(stroke*Math.PI));
            line([[px+8,bladeY-13],[px,bladeY]],'#c5a477',1.4);
            polygon([[px-2,bladeY-2],[px+2,bladeY-2],[px+1.6,bladeY+2],[px-1.6,bladeY+2]],'#c0d1bd');
            if(stroke>.4)dot(px+4+stroke*5,py-6*Math.sin(stroke*Math.PI),'#b2885d',2);
          }else{
            const lift=(progress-.65)/.35;
            const tip=py+depth-15*lift;
            line([[px,tip-8],[px,tip]],'#bdd1c1',1.5);
            line([[px-3,tip-8],[px+3,tip-8]],'#bdd1c1',1.1);
            dot(px,tip,'#bd865f',2.2);
          }
        }

      }
      if(stage>=.2&&stage<.84){
        ctx.save();
        ctx.globalAlpha=Math.min(1,(.84-stage)/.04);
        solid(base+43,43,36,17,soil,2,['#344a41','#253933','#263f35']);
        for(let i=0;i<samples.length;i++){
          const x=base+49+i*10;
          surface(x-3,46,6,12,11,'#a9ad91');
          surface(x-2.4,47,4.8,10,11.1,'#544b3b');
          const layers=[['#be8d56','#a8754b','#785b45'],['#a58561','#81654c','#695242'],['#927351','#795440','#543e36']][i];
          for(let depth=0;depth<3;depth++){
            surface(x-1.8,48+depth*2.5,3.6,2.5,11.3,layers[depth]);
          }
          for(let grain=0;grain<9;grain++){
            const [gx,gy]=project(x+(random(grain*13+i)-.5)*3,48+random(grain*17)*7.5,11.4);
            dot(gx,gy,grain%2?'#dcc4a285':'#443428a0',.55+random(grain*3.3)*.55);
          }
          surface(x-2.4,55.7,4.8,1.3,11.5,'#dfd2ad');
        }
        ctx.restore();
      }
      if(stage>=.8){
        ctx.save();
        ctx.globalAlpha=Math.min(1,(stage-.8)/.04);
        const planting=[
          [36,49,17,4,.93,['#527856','#83a46b','#b9bf78']],
          [81,52,14,8,.84,['#477364','#70a48d','#a0b8a2']],
          [53,56,8,1,.77,['#806857','#ad8962','#cba47a']],
          [93,58,6,3,.82,['#658570','#86a98a','#a5bb9d']],
          [28,61,3,2,.66,['#8e9355','#b5b270','#d0c893']],
          [67,62,4,5,.73,['#657b61','#8ca477','#b6bf8b']]
        ];
        for(const [i,[x,z,size,seed,opacity,palette]] of planting.entries()){
          const [px,py]=project(base+x,z,soil);
          ctx.beginPath();
          ctx.ellipse(px,py,10,4,0,0,Math.PI*2);
          ctx.strokeStyle='#c2d9a99c';
          ctx.lineWidth=.8;
          ctx.stroke();
          const reveal=Math.max(0,Math.min(1,(stage-.8-i*.025)/.04));
          if(reveal>0){
            ctx.save();
            ctx.globalAlpha=reveal*opacity;
            tree(base+x,z,size,seed,soil,palette);
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }
    if(area===1){
      solid(base+19,24,106,24,0,43,['#a4b09a','#536a59','#354e45']);
      const swaps=[39,59,78,47,89,98];
      const cycle=active?Math.max(0,Math.min(swaps.length,(birdProgress-.36)/.52*swaps.length)):0;
      for(let row=0;row<7;row++)for(let col=0;col<17;col++){
        const n=row*17+col;
        const slot=swaps.indexOf(n);
        const fraction=slot<0?0:Math.max(0,Math.min(1,cycle-slot));
        const replacing=fraction>0&&fraction<1;
        const incoming=fraction>=.53;
        const [x,y]=project(base+22+col*6,49,39-row*5);
        const shift=replacing?Math.sin(fraction*Math.PI)*15:0;
        ctx.fillStyle='#304641';
        ctx.fillRect(x-5,y-3.5,10,7);
        if(replacing)line([[x,y],[x,y+17]],amber,.8);
        const p=[x+(replacing?(incoming?4:-4)*shift/15:0),y+shift];
        const color=incoming?'#a7bd73':greens[(col*7+row*3)%5];
        polygon([[p[0]-4,p[1]],[p[0]-2,p[1]-4],[p[0]+4,p[1]-4],[p[0]+6,p[1]+1],[p[0]+1,p[1]+5]],color);
        for(let leaf=0;leaf<4;leaf++){
          const direction=leaf%2?1:-1;
          const [lx,ly]=[p[0]+direction*(1+leaf*.43),p[1]-1.5-leaf*.62];
          line([[p[0],p[1]+2],[lx,ly]],'#385a48',.55);
          const pulse=active&&birdProgress>.36&&!reduceMotion.matches?.76+.24*Math.sin(birdProgress*44-col*.57-row*.36):1;
          ctx.save();
          ctx.globalAlpha=pulse;
          dot(lx,ly,incoming?'#e0ce82':['#86a977','#b1c491','#699681'][(n+leaf)%3],1.8);
          ctx.restore();
        }
      }
      solid(base+39,67,49,7,0,5,['#b7a187','#746853','#4c594d']);
      if(active){
        const ratio=ctx.canvas?.clientWidth/ctx.canvas?.clientHeight||width/height;
        const visibleWidth=Math.min(width,height*ratio),visibleHeight=Math.min(height,width/ratio);
        const center=(width-visibleWidth)*.66+visibleWidth*.52;
        const top=(height-visibleHeight)*.5+13;
        const panelWidth=Math.min(154,visibleWidth*.8);
        const left=center-panelWidth/2;
        const installed=Math.floor(cycle);
        ctx.fillStyle='#182f29';
        ctx.fillRect(left,top,panelWidth,35);
        ctx.strokeStyle='#78957e';
        ctx.strokeRect(left,top,panelWidth,35);
        const canvasScale=Math.max((ctx.canvas?.clientWidth||width)/width,(ctx.canvas?.clientHeight||height)/height);
        ctx.font='600 '+14.88/canvasScale+'px Lato,system-ui';
        ctx.fillStyle='#f3f1e6';
        ctx.fillText('Green-wall replacement · illustrative',left+6,top+9,panelWidth-12);
        ctx.font='400 '+13.44/canvasScale+'px Lato,system-ui';
        const analysis=birdProgress<.22?'Bring the VOC laboratory notes'
          :birdProgress<=.36?'Scan notes → rank plants by VOC trends'
          :installed<swaps.length?'Replace priority module '+(installed+1)+' of '+swaps.length
          :'Replacement plan complete';
        ctx.fillText(analysis,left+6,top+19,panelWidth-12);
        ctx.fillText('Budget remaining: '+(swaps.length-installed)+' modules',left+6,top+29,panelWidth-12);
      }
    }
    if(area===2){
      polygon([project(base+9,23,6),project(base+127,23,6),project(base+127,23,37),project(base+9,23,37)],'#283f3a');
      line([project(base+9,23,37),project(base+127,23,37)],'#708c7c',1);
      solid(base+10,24,116,54,0,4,['#879e87','#596e60','#435a52']);
      for(let room=0;room<3;room++){
        const x=base+17+room*36;
        const z=34;
        solid(x,z,30,29,4,34,['#425451','#253936','#172a28']);
        const front=z+29;
        const window=[project(x+2,front,7),project(x+28,front,7),project(x+28,front,34),project(x+2,front,34)];
        polygon(window,clock>.55?'#344d46':'#526b58');
        line([...window,window[0]],'#8fba94',1);
        const lamp=[project(x+9,front,31),project(x+22,front,31)];
        line(lamp,clock>.55?'#80998e':'#e5e9b7',2);
        const [sensorX,sensorY]=project(x+24,front,26);
        polygon([[sensorX-3,sensorY-3],[sensorX+3,sensorY-3],[sensorX+3,sensorY+2],[sensorX-3,sensorY+2]],'#203832');
        dot(sensorX,sensorY,clock>.25?ice:'#668478',1.7);
        solid(x+12,front-5,8,5,8,4,['#b78b62','#8d684f','#6e5445']);
        if(room===2)tree(x+16,front,11,2,12);
        if(room>0)solid(x+5,front-3,3,3,8,5,['#dcbe87','#6e6450','#504c42']);
        const statusPhase=(birdProgress*2+room/3)%1;
        const working=active&&statusPhase>.22;
        const [statusX,statusY]=project(x+15,front,36);
        const canvasScale=Math.max((ctx.canvas?.clientWidth||width)/width,(ctx.canvas?.clientHeight||height)/height);
        ctx.font='600 '+Math.min(5,14.88/canvasScale)+'px Lato,system-ui';
        const status=working?'In progress':'Ready';
        const labelWidth=ctx.measureText(status).width;
        polygon([project(x+2,front,37.7),project(x+28,front,37.7),project(x+28,front,34.4),project(x+2,front,34.4)],'#192b28');
        ctx.fillStyle='#f3f1e6';
        ctx.textAlign='center';
        ctx.fillText(status,statusX+2,statusY+1.7,41);
        ctx.textAlign='start';
        ctx.save();
        ctx.globalAlpha=working&&!reduceMotion.matches?.6+.4*Math.cos((birdProgress*5+room*.19)*Math.PI*2):1;
        dot(statusX-Math.min(labelWidth,41)/2-2,statusY-.3,working?'#ff5554':'#87968a',2.5);
        ctx.restore();
        if(room>0&&clock>.25)for(let p=0;p<(room===2&&clock>.68?5:9);p++){
          const [px,py]=project(x+4+(p*11+clock*30)%22,front,15+p%5*2.6);
          dot(px,py,amber,2);
        }
      }

    }
    if(area===3){
      for(const [index,offset] of [8,76].entries()){
        const plot=base+offset;
        solid(plot,22,59,59,0,4,['#738567','#516853','#3d574a']);
        surface(plot+4,27,51,49,4.1,'#687d61');
        surface(plot+6,33,46,11,4.5,'#b5a987');
        surface(plot+24,76,16,5,4.6,'#304a47');
        if(index===1){
          surface(plot+7,52,45,19,4.6,'#324e43');
          surface(plot+13,56,34,11,4.7,'#487c72');
          for(let i=0;i<12;i++){
            const [x,y]=project(plot+9+i%6*8,53+Math.floor(i/6)*16,4.8);
            line([[x-2,y-4],[x,y],[x+3,y-6]],greens[3+i%2],1.5);
          }
        }
        for(const [track,x] of [18,29,40].entries()){
          const end=index===1&&track!==1?62:80;
          for(let drop=0;drop<3;drop++){
            const z=35+((clock*2+drop/3+track*.14)%1)*(end-35);
            const bend=Math.max(0,(z-44)/36);
            const [px,py]=project(plot+x+(32-x)*bend,z,5.4);
            dot(px,py,'#caefe3',index===1&&track===1?1.4:2.7);
          }
        }
      }
    }
    for(const [x,z,n] of [[base+1,80,2],[base+139,76,3],[base+5,17,1]]){
      if((area===1||area===2)&&n===1)continue;
      tree(x,z,11+n*2,n+area);
    }
  }
  let walkingProgress=birdProgress;
  if(scene===2){
    walkingProgress=birdProgress<.22?birdProgress/.22*.25
      :birdProgress<=.36?.25
      :.25+(birdProgress-.36)/.64*.75;
  }
  let facing=1;
  let gaze=0;
  if(scene===1&&!reduceMotion.matches){
    const route=[[0,0],[.19,.30],[.29,.30],[.43,.53],[.54,.39],[.63,.47],[.72,.63],[.81,.63],[1,1]];
    const next=route.findIndex(([time])=>time>=birdProgress);
    if(next>0){
      const [start,from]=route[next-1], [end,to]=route[next];
      const t=(birdProgress-start)/(end-start);
      walkingProgress=from+(to-from)*t*t*(3-2*t);
      facing=to<from?-1:1;
    }
    const target=birdProgress<.33?.24:birdProgress<.63?.49:.73;
    gaze=Math.max(-1,Math.min(1,(target-walkingProgress)*9));
  }
  const stride=walkingProgress*(scene===3?6:scene===0?19:9)*Math.PI*2;
  const [px,py]=project(scene*148+15+walkingProgress*148,98);
  if(scene===0){
    const [deskX,deskY]=project(89,98);
    line([[deskX-15,deskY-17],[deskX-13,deskY-4],[deskX-13,deskY+3]],'#82745b',2);
    line([[deskX-3,deskY-4],[deskX-3,deskY+3]],'#82745b',2);
    line([[deskX-14,deskY-4],[deskX-2,deskY-4]],'#ae9875',2.6);
    for(const offset of [12,36])line([[deskX+offset,deskY-10],[deskX+offset,deskY+3]],'#6f6653',2);
    polygon([[deskX+5,deskY-12],[deskX+38,deskY-12],[deskX+42,deskY-15],[deskX+9,deskY-15]],'#a08d6e');
    polygon([[deskX+23,deskY-15],[deskX+39,deskY-15],[deskX+38,deskY-27],[deskX+24,deskY-27]],'#152d2a');
    line([[deskX+25,deskY-24],[deskX+35,deskY-24]],'#87b9a2',1);
    line([[deskX+25,deskY-21],[deskX+32,deskY-21]],'#87b9a2',.7);
    line([[deskX+6,deskY-13],[deskX+17,deskY-13]],'#28352d',2);
  }
  if(birdWatching){
    const seated=Math.min(1,brownfieldStage/.025,(1-brownfieldStage)/.025);
    const bob=seated*1.3;
    for(const [offset,color] of [[1,'#987151'],[-2,'#c59570']]){
      const hip=[px-5+offset,py-6+bob];
      const knee=[px+3+offset,py-4];
      const toe=[px+5+offset,py+2];
      line([hip,knee,[toe[0]-2,toe[1]],toe],color,1.3);
    }
    dot(px-6,py-9+bob,'#e9eddf',11);
    polygon([[px-8,py-14+bob],[px-4,py-8+bob],[px-1,py-14+bob]],'#a9b5a2');
    dot(px-3,py-17+bob,'#cde5ac',8);
    dot(px,py-19+bob,'#223c30',1.4);
    polygon([[px+1,py-17+bob],[px+6,py-16+bob],[px+1,py-15+bob]],amber);
    for(const side of [0,1]){
      const tap=Math.sin(brownfieldStage*170+side*Math.PI)*seated;
      const handX=px+7+side*2;
      const handY=py-13+tap*.7;
      line([[px-1,py-9+bob],[px+3,py-9+bob],[handX,handY]],'#e9eddf',2.2);
      dot(handX,handY,greens[4],2);
    }
  }else{
  dot(px-4,py-13,greens[4],5);
  dot(px-6,py-9,greens[3],11);
  if(scene===1){
    const headX=px-5+facing*2+gaze*2;
    dot(headX,py-16,'#cde5ac',8);
    dot(headX+gaze*2,py-18.5,'#223c30',1.5);
    polygon([[headX+facing*3,py-16],[headX+facing*7,py-16],[headX+facing*3,py-14]],amber);
    const adjust=Math.max(0,1-Math.abs(birdProgress-.245)/.045);
    const frameY=py-20.4-adjust*1.3;
    ctx.strokeStyle='#273b34';
    ctx.lineWidth=.85;
    ctx.strokeRect(headX-3,frameY,6.2,4);
    line([[headX-3,frameY+1],[headX-5,frameY+.5]],'#273b34',.85);
    if(adjust>0){
      const wingX=px-1+(headX+3-(px-1))*adjust;
      const wingY=py-8+(frameY+3-(py-8))*adjust;
      line([[px-3,py-9],[wingX,wingY]],'#a3bb8f',2);
      dot(wingX,wingY,'#cde5ac',2.4);
    }
  }else{
    dot(px-4,py-(birdWatching?16:14),'#cde5ac',8);
    dot(px-3,py-(birdWatching?18:16),'#223c30',1);
    dot(px+2,py-(birdWatching?18:16),'#223c30',1);
  }
  const scanning=scene===2&&birdProgress>=.22&&birdProgress<=.36;
  function drawNotebookTrend(x,y){
    line([[x,y+2],[x+2,y],[x+4,y+3],[x+6,y+2],[x+8,y+4]],'#72b7a1',.85);
    line([[x,y+4],[x+2,y+3],[x+4,y+5],[x+6,y+4],[x+8,y+5]],'#d0a36f',.7);
  }
  if(scene===2){
    const [deskX,deskY]=project(scene*148+52,98);
    line([[deskX+10,deskY-12],[deskX+10,deskY+2]],'#9b8869',1.8);
    line([[deskX+32,deskY-12],[deskX+32,deskY+2]],'#9b8869',1.8);
    line([[deskX+5,deskY-12],[deskX+36,deskY-12]],'#b39a77',3);
    ctx.fillStyle='#213b35';
    ctx.fillRect(deskX+22,deskY-24,13,10);
    if(birdProgress>.36)drawNotebookTrend(deskX+24,deskY-22);
    else line([[deskX+24,deskY-21],[deskX+32,deskY-21]],ice,1);
    if(scanning){
      ctx.fillStyle='#e9d9ac';
      ctx.fillRect(deskX+9,deskY-18,11,7);
      drawNotebookTrend(deskX+10,deskY-17);
      const scanX=deskX+9+(reduceMotion.matches?.5:((birdProgress-.22)/.14))*11;
      line([[scanX,deskY-17],[scanX,deskY-11]],ice,1);
      line([[px,py-9],[deskX+10,deskY-14]],'#a3bb8f',1.4);
    }
  }
  if(scene===1||(scene===2&&birdProgress<.22)){
    const notebookX=px+4,notebookY=py-10;
    const carrying=scene===2||birdProgress>.84;
    const paper=carrying?[[0,0],[7,-1],[8,8],[1,9]]:[[0,0],[12,-2],[13,6],[1,8]];
    polygon(paper.map(([x,y])=>[notebookX+x,notebookY+y]),'#77644c');
    polygon(paper.map(([x,y])=>[notebookX+x-.8,notebookY+y-.8]),'#eadfbb');
    if(carrying){
      ctx.save();
      ctx.translate(notebookX+.2,notebookY+1);
      ctx.scale(.73,.85);
      drawNotebookTrend(0,0);
      ctx.restore();
    }
    if(!carrying){
      const trace=[[1,2],[3,1],[5,3],[7,2],[9,4],[11,4]];
      const written=Math.max(0,Math.min(1,(birdProgress-.30)/.51));
      const points=trace.slice(0,Math.floor(written*5)+1).map(([x,y])=>[notebookX+x,notebookY+y]);
      if(points.length>1)line(points,'#537466',.65);
      if(written>0&&written<1){
        const [penX,penY]=points[points.length-1];
        line([[px-2,py-8],[penX-1,penY-2]],'#a3bb8f',1.4);
        line([[penX-1,penY-3],[penX,penY]],'#4a493b',.85);
      }
    }
  }
  for(const [offset,phaseOffset] of [[-4,0],[3,Math.PI]]){
    const step=stride+phaseOffset;
    const footX=px+offset+Math.cos(step)*3;
    const footY=py+3-Math.max(0,Math.sin(step))*3.5;
    line([[px+offset,py-2],[footX,footY]],'#af8567',.9);
    dot(footX,footY,'#c59570',2);
  }
  }
  if(scene===3){
    ctx.fillStyle='#14342f';
    ctx.fillRect(px-9,py-17,15,5);
    ctx.fillStyle=ice;
    ctx.fillRect(px-8,py-16,5,3);
    ctx.fillRect(px,py-16,5,3);
  }
  const fade=ctx.createLinearGradient(0,0,0,height);
  fade.addColorStop(0,'#0b171455');
  fade.addColorStop(.65,'#0b171400');
  fade.addColorStop(1,'#0b1714dc');
  ctx.fillStyle=fade;
  ctx.fillRect(0,0,width,height);

  const showBrownfieldDetail=scene===0&&birdWatching&&brownfieldStage>=.2;
  if(showBrownfieldDetail){
    ctx.save();
    ctx.globalAlpha=Math.min(1,(1-brownfieldStage)/.055);
    const step=Math.min(4,Math.floor(brownfieldStage*5));
    if(step===1||step===2){
      const edge=step===1?Math.min(brownfieldStage-.2,.4-brownfieldStage):brownfieldStage-.4;
      ctx.globalAlpha*=Math.min(1,Math.max(0,edge/.035));
    }
    const ratio=ctx.canvas?.clientWidth/ctx.canvas?.clientHeight||width/height;
    const visibleWidth=Math.min(width,height*ratio);
    const visibleHeight=Math.min(height,width/ratio);
    const x=(width-visibleWidth)*.66+visibleWidth*.76;
    const y=(height-visibleHeight)*.5+visibleHeight*.28;
    if(step===1){
      const w=Math.min(91,visibleWidth*.29), h=w*1.06;
      const scale=Math.max((ctx.canvas?.clientWidth||width)/width,(ctx.canvas?.clientHeight||height)/height);
      const cx=(width-visibleWidth)*.66+visibleWidth*.81;
      const left=cx-w/2, top=y-h*.49;
      const sample=project(69,51,11);
      line([sample,[left+w*.17,top+h*.86]],amber,1);
      dot(...sample,amber,2);
      polygon([[left,top],[left+w*.85,top],[left+w,top+w*.15],[left+w,top+h],[left,top+h]],'#20382e');
      line([[left,top],[left+w*.85,top],[left+w,top+w*.15],[left+w,top+h],[left,top+h],[left,top]],'#b6c89d',.9);
      polygon([[left+w*.85,top],[left+w*.85,top+w*.15],[left+w,top+w*.15]],'#607857');
      ctx.fillStyle='#e5ead5';
      ctx.font='600 '+Math.min(14.88/scale,w*.095)+'px Lato,system-ui';
      ctx.fillText('Soil test report',left+w*.09,top+h*.18);
      const rows=[['pH','6.98'],['Salts (EC)','1.77 mS/cm'],['Organic matter','3.9%'],['Estimated lead','216 ppm'],['Texture','Loamy sand']];
      ctx.font='400 '+Math.min(13.44/scale,w*.064)+'px Lato,system-ui';
      rows.forEach(([label,value],i)=>{
        const py=top+h*(.34+i*.118);
        line([[left+w*.09,py-h*.078],[left+w*.91,py-h*.078]],'#476151',.45);
        ctx.textAlign='left';
        ctx.fillStyle='#d3dfd2';
        ctx.fillText(label,left+w*.09,py);
        ctx.textAlign='right';
        ctx.fillStyle=amber;
        ctx.fillText(value,left+w*.91,py);
      });
      ctx.textAlign='start';
    }else{
      const left=(width-visibleWidth)*.66+visibleWidth*.17;
      const gap=visibleWidth*.205;
      const r=Math.min(22,gap*.32),cy=y-r*.29;
      const scale=Math.max((ctx.canvas?.clientWidth||width)/width,(ctx.canvas?.clientHeight||height)/height);
      const label=(value,x,y,size=14.88,weight=600,color='#e5ead5')=>{
        ctx.font=weight+' '+Math.min(size/scale,gap*.12)+'px Lato,system-ui';
        ctx.fillStyle=color;
        ctx.textAlign='center';
        ctx.fillText(value,x,y);
      };
      const plant=[[.72,.68,.57,.86,.71],'#a8ce9d'];
      const soil=[[6.98/14,1,.75,.75,.5],amber];
      [['Plant traits',[plant]],['Soil traits',[soil]],['Combined profile',[plant,soil]]].forEach(([name,profiles],index)=>{
        const cx=left+gap*index;
        const vertex=(i,k)=>[cx+Math.sin(i*Math.PI*.4)*r*k,cy-Math.cos(i*Math.PI*.4)*r*k];
        for(const k of [.5,1]){
          const ring=plant[0].map((_,i)=>vertex(i,k));
          line([...ring,ring[0]],'#8da68c',.65);
        }
        plant[0].forEach((_,i)=>line([[cx,cy],vertex(i,1)],'#668471',.55));
        for(const [values,color] of profiles){
          ctx.save();
          const reveal=Math.max(0,Math.min(1,(brownfieldStage-.44)/.19));
          if(color===plant[1])ctx.globalAlpha*=reveal*(.86+.14*Math.cos(brownfieldStage*110));
          const points=values.map((value,i)=>vertex(i,value));
          polygon(points,color+'48');
          line([...points,points[0]],color,1);
          ctx.restore();
        }
        label(name,cx,cy-r-9);
      });
      label('+',left+gap*.5,cy+2);
      label('=',left+gap*1.5,cy+2);
      if(step>=3){
        label('→',left+gap*2.5,cy+2);
        const result=left+gap*3.1;
        label('Plant shortlist',result,cy-r-9);
        const plants=['Honey locust','Sycamore maple','Staghorn sumac','Black swallow-wort','Tall rye grass','Bird’s-foot trefoil'];
        const scroll=(brownfieldStage-.6)*10;
        const rowHeight=r*.54;
        for(let i=0;i<5;i++){
          const index=(Math.floor(scroll)+i)%plants.length;
          const py=cy-r+(i-scroll%1)*rowHeight;
          if(py<cy-r||py>cy+r*1.23)continue;
          ctx.save();
          ctx.globalAlpha*=Math.min(1,(py-(cy-r))/5,(cy+r*1.23-py)/5);
          const ix=result-gap*.46, tint=['#a8ce9d','#8bb39e','#d3ac77'][index%3];
          line([[ix,py+2],[ix,py-4]],'#9c956e',.8);
          dot(ix-1.6,py-2,tint,3);
          dot(ix+1.7,py-3,tint,3.5);
          label(plants[index],result+gap*.055,py,13.44,400);
          ctx.restore();
        }
      }
      ctx.textAlign='start';
    }

  }
  if(showBrownfieldDetail)ctx.restore();
  if(scene===3&&(phase>.14&&phase<.94||reduceMotion.matches)){
    const progress=Math.max(0,Math.min(.999,(birdProgress-.14)/.72));
    const {site,plants,colors,heights}=arPlantingScenarios[Math.floor(progress*3)];
    ctx.save();
    ctx.globalAlpha=reduceMotion.matches?1:Math.min(1,(phase-.14)/.07,(.94-phase)/.05);
    const viewportRatio=ctx.canvas?.clientWidth/ctx.canvas?.clientHeight||width/height;
    const visibleWidth=Math.min(width,height*viewportRatio);
    const visibleHeight=Math.min(height,width/viewportRatio);
    const alignment=typeof window!=='undefined'&&window.innerWidth<=800?.63:.68;
    const scale=Math.min(visibleWidth*.81/432,visibleHeight*.39/100,.84);
    ctx.translate((width-visibleWidth)*alignment+visibleWidth*.5-240*scale,(height-visibleHeight)*.5+visibleHeight*.07);
    ctx.scale(scale,scale);
    function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
    function label(value,x,y,size=9,color='#e0efda'){
      ctx.fillStyle=color;
      ctx.font=`600 ${size}px Lato,system-ui,sans-serif`;
      ctx.fillText(value,x,y);
    }
    const rim=[[24,20],[38,10],[193,8],[221,16],[258,16],[282,8],[439,10],[455,22],[451,78],[435,98],[410,106],[282,102],[253,85],[228,85],[202,103],[64,106],[38,96],[25,77]];
    polygon(rim,'#102a25');
    line([...rim,rim[0]],'#a5c8b2',2);
    label('Plant Selection',45,24,10,ice);
    label(site.join(' · '),45,36,7);
    const selection=progress*9;
    const catalog=arPlantingScenarios.flatMap(item=>item.plants);
    const current=Math.floor(selection);
    box(43,57,152,13,'#335347');
    for(let row=-2;row<=3;row++){
      const y=68+(row-selection%1)*14;
      if(y<45||y>94)continue;
      const index=(current+row+9)%9;
      label(catalog[index],50,y,9,index===current?'#e1f6ae':'#aac0b3');
    }
    const selected=current%3;
    const layout=[[-17,-4,0],[6,-6,2],[20,2,1],[-5,6,1],[10,7,0]].map(([x,z,i],slot)=>[x,z,slot===1||slot===3?selected:i]);
    label('Planting Plan',258,30,10,ice);
    box(335,15,67,28,'#3a5545');
    for(const [x,z,i] of layout){
      const cx=369+x,cy=29+z;
      for(let leaf=0;leaf<8;leaf++){
        const a=leaf*Math.PI/4,r=3+i;
        const tip=[cx+r*Math.cos(a),cy+r*Math.sin(a)];
        if(i===0)line([[cx,cy],tip],colors[i],.9);
        else dot(...tip,colors[i],i===1?2.7:5);
      }
      dot(cx,cy,i===1?'#f1dca8':colors[i],3);
    }
    line([[273,48],[423,48]],'#547668',.7);
    label('Real-time Rendering',255,62,9,ice);
    const angle=progress*Math.PI*6;
    function rotate(x,z){
      return [379+x*Math.cos(angle)-z*Math.sin(angle),x*Math.sin(angle)+z*Math.cos(angle)];
    }
    const bed=[[-28,-13],[28,-13],[28,13],[-28,13]].map(([x,z])=>{
      const [u,v]=rotate(x,z);
      return [u,86+v*.28];
    });
    polygon(bed,'#596546');
    const specimens=layout.map(([x,z,i])=>[...rotate(x,z),i]).sort((a,b)=>a[1]-b[1]);
    for(const [x,z,i] of specimens){
      const ground=86+z*.28,h=heights[i]*.27;
      for(let stem=-2;stem<=2;stem++){
        const tip=x+stem*2.6,y=ground-h+Math.abs(stem)*2;
        line([[x,ground],[tip,y]],'#98ac81',1);
        dot(tip,y,colors[i],i===2?8:4);
      }
    }
    ctx.restore();
  }

}

function home() {
  const sections=[
    ['research','Research','Research themes, methods and publications','design/phyto-page-01.jpg'],
    ['design','Design','Selected design projects and professional practice','design/phyto-page-01.jpg'],
    ['teaching','Teaching','Courses, studios and student work','teaching/land467-flood-page-01.jpg']
  ];
  app.innerHTML = '<div class="landing"><h1>Xiwei Shen, <span class="degree">Ph.D.</span></h1><p class="role">Assistant Professor of Landscape Architecture<br>University of Nevada, Las Vegas</p><nav class="section-cards" aria-label="Explore the site">'+sections.map(([id,title,description,image])=>'<a class="section-card" href="#'+id+'"><img src="'+image+'" alt=""><span><strong>'+title+'</strong><small>'+description+'</small></span></a>').join('')+'</nav></div>';
}
function researchOverview() {
  app.innerHTML = '<div class="home"><div class="intro"><h1>Xiwei Shen, <span class="degree">Ph.D.</span></h1><p class="role">Assistant Professor of Landscape Architecture<br>University of Nevada, Las Vegas</p><div class="weather-panel"><h2 class="weather-heading"></h2><section class="weather-stats" aria-label="Weather statistics"></section><figure class="weather-cutaway"></figure></div>' +
    '<div class="weather-panel crowd-panel" hidden><h2 class="weather-heading crowd-heading">'+crowdSummary[0]+'</h2><section class="weather-stats"><h2 class="crowd-claim">'+crowdSummary[1]+'</h2><p class="crowd-copy">'+crowdSummary[2]+'</p><ol class="crowd-method" aria-label="Research workflow">'+crowdWorkflow.map((step,i)=>'<li><strong>'+['Data','Analysis','Output'][i]+'</strong>'+step+'</li>').join('')+'</ol></section></div>'+pixelLab()+'<div class="intro-spacer"></div><div class="focus-dock"><p class="focus-label" id="focus-label">Research Focus</p>' +
    '<div class="theme-nav" role="group" aria-labelledby="focus-label">' + data.themes.map(theme => '<a class="theme-link" href="#' + theme.id + '">' + theme.short + '</a>').join('') + '</div></div>' +
    '</div><div class="visual"><div class="desert-landscape" aria-hidden="true">'+(document.getElementById('desert-landscape')?.innerHTML??'')+'</div><canvas class="terrain" aria-hidden="true"></canvas></div><dialog class="event-photo" aria-labelledby="photo-title"><form method="dialog"><button type="submit">Close</button></form><div class="photo-content"></div></dialog></div>';
  const links = [...app.querySelectorAll('.theme-link')];
  const canvas = app.querySelector('.terrain');
  const cutaway = app.querySelector('.weather-cutaway');
  const panel = app.querySelector('.weather-panel');
  const pixel = app.querySelector('.pixel-lab');
  const pixelStage = app.querySelector('.pixel-stage');
  const restorationPanel=app.querySelector('.restoration-panel');
  const restorationHeading=app.querySelector('.restoration-heading');
  const restorationClaim=app.querySelector('.restoration-claim');
  const restorationKey=app.querySelector('.restoration-key');
  const restorationCaption=app.querySelector('.restoration-caption');
  const restorationDetail=app.querySelector('.restoration-detail');
  const weatherHeading = app.querySelector('.weather-heading');
  const stats = app.querySelector('.weather-stats');
  const dialog = app.querySelector('.event-photo');
  const cutaways = [
    {metric:'heat',starts:0,ends:5.6,title:'Record heat · Las Vegas',date:'July 7, 2024 · 120°F / 48.9°C',credit:'NWS Las Vegas time-lapse',source:'https://www.foxweather.com/weather-news/heat-wave-dozens-all-time-temperature-records-west-california-nevada',frames:data.vegas.heatArchive},
    {metric:'flood',starts:5.6,ends:9,title:'Las Vegas Wash flash flood',date:'July 8, 1999',credit:'USGS archive',source:data.vegas.events[0].source,frames:data.vegas.events.filter(event=>event.type==='flood')},
    {metric:'dust',starts:9,ends:13.8,title:'High-wind dust event',date:'April 11, 2022',credit:'Clark County camera sequence',source:data.vegas.dustArchiveUrl,frames:data.vegas.dustArchive},
    {metric:'storm',starts:13.8,ends:16.8,title:'Lightning over Las Vegas',date:'October 19, 2010',credit:'Thomas Dwyer · CC BY 2.0',source:data.vegas.events.at(-1).source,frames:data.vegas.events.filter(event=>event.type==='storm')}
  ];
  let shownCutaway;
  let activeMetric;
  function showStats(metric){
    if(metric===activeMetric)return;
    activeMetric=metric;
    stats.hidden=!metric;
    if(!metric)return;
    weatherHeading.textContent={
      heat:'Extreme Heat and Green Infrastructure',
      flood:'Flood and Urban Management',
      dust:'Air Quality and Built Environment',
      storm:'Stormwater Management'
    }[metric];
    const annual=data.vegas.weatherStats;
    const eventsSource='https://www.ncei.noaa.gov/access/storm-events-database/';
    const definitions={
      heat:['Days reaching 110°F','Daily maximum ≥ 110°F / 43.3°C · Harry Reid Airport','NOAA daily summaries','https://www.ncei.noaa.gov/cdo-web/datasets/GHCND/stations/GHCND:USW00023169/detail',annual.map(row=>[row.year,row.heat])],
      flood:['Reported flood events','Flood + Flash Flood · Clark County, NV','NOAA Storm Events',eventsSource,annual.map(row=>[row.year,row.flood])],
      storm:['Thunderstorm wind reports','Thunderstorm Wind · Clark County, NV','NOAA Storm Events',eventsSource,annual.map(row=>[row.year,row.storm])],
      dust:['Dust event · 24-hour PM₁₀','Apr 11, 2022 · four highest shown · µg/m³','Clark County report',data.vegas.dustArchiveUrl,[...data.vegas.dustSites].sort((a,b)=>b.pm10-a.pm10).slice(0,4).map(site=>[site.name.replace(' Community Center','').replace(' High School',''),site.pm10])]
    };
    const [title,scope,source,url,rows]=definitions[metric];
    const max=Math.max(1,...rows.map(([,value])=>value));
    stats.innerHTML='<h2>'+title+'</h2><p class="stats-meta">'+scope+'</p><ul class="stats-bars" aria-label="'+title+'">'+rows.map(([name,value],index)=>
      '<li><div class="stats-track"><span class="stats-value">'+value+'</span><span aria-hidden="true" class="stats-fill" style="--index:'+index+';--level:'+(value/max*72)+'%"></span></div><span class="stats-year">'+name+'</span></li>'
    ).join('')+'</ul><a href="'+url+'" target="_blank" rel="noopener">'+source+'</a>';
  }
  let cutawayImages=[];
  function showCutaway(time){
    const scene=cutaways.find(item=>time>=item.starts && time<item.ends);
    if(scene!==shownCutaway){
      shownCutaway=scene;
      panel.style.visibility=scene?'visible':'hidden';
      if(!scene)return;
      showStats(scene.metric);
      const media=scene.frames.map(frame=>'<img src="'+frame.image+'" alt="'+frame.alt+'">').join('');
      cutaway.innerHTML='<div class="cutaway-media">'+media+'<span class="thermal-label">Illustrative false color</span></div><figcaption>'+scene.title+'<small>'+scene.date+' · <a href="'+scene.source+'" target="_blank" rel="noopener">'+scene.credit+'</a></small></figcaption>';
      cutawayImages=[...cutaway.querySelectorAll('img')];
    }
    if(!scene)return;
    const ease=value=>{
      const clamped=Math.max(0,Math.min(1,value));
      return clamped*clamped*(3-2*clamped);
    };
    const local=time-scene.starts;
    const length=scene.ends-scene.starts;
    const opacity=reduceMotion.matches?1:ease(local/.5)*ease((length-local)/.55);
    panel.style.opacity=opacity;
    panel.style.transform=reduceMotion.matches?'none':'translateY('+((1-opacity)*8)+'px)';
    const progress=local/length*(cutawayImages.length-1);
    for(const [index,frame] of cutawayImages.entries()){
      frame.style.opacity=index===0?1:ease((progress-index+.78)/.65);
      frame.style.transform=reduceMotion.matches?'none':'scale('+(1.02+local/length*.09)+')';
    }
  }
  let pins=[];
  let restorationElapsed=0;
  let drag=null;
  let restorationPaused=false;
  const terrainPlayback={paused:false,dragging:false,seek:null};
  let mapDrag=null;
  let ignoreMapClick=false;
  function playPixelLab(start=null){
    const painter=pixelStage.getContext('2d');
    const movementLength=10400/2.35;
    const pauseLength=1000;
    const chapterLength=movementLength+pauseLength;
    const midpoint=movementLength/2;
    const easeLength=380;
    function cameraTime(local){
      if(local<midpoint-easeLength)return local;
      if(local<midpoint){
        const t=(local-midpoint+easeLength)/easeLength;
        return midpoint-easeLength+easeLength*(t+t*t-t*t*t);
      }
      if(local<midpoint+pauseLength)return midpoint;
      if(local<midpoint+pauseLength+easeLength){
        const t=(local-midpoint-pauseLength)/easeLength;
        return midpoint+easeLength*(2*t*t-t*t*t);
      }
      return local-pauseLength;
    }
    let began;
    let previous=-1;
    let previousNarration=-1;
    let wasRadarTransitioning=false;
    let previousTick=-1;
    let previousBirdFrame=-1;
    let previousStudyStep=-1;
    const detailPainter=restorationDetail.getContext('2d');
    function frame(now){
      if(began===undefined)began=now;
      const still=reduceMotion.matches;
      const wallElapsed=now-began;
      const entryEase=850;
      const playTime=still||start!==null?wallElapsed:wallElapsed<entryEase
        ? wallElapsed*wallElapsed/(2*entryEase)
        : wallElapsed-entryEase/2;
      const arDurationFactor=1.7;
      const wallDurationFactor=1.5;
      const studyExtra=8000;
      const cycle=studyExtra+chapterLength*(restorationChapters.length-2+arDurationFactor+wallDurationFactor);
      const position=drag?drag.position:restorationPaused?restorationElapsed:(start??0)+playTime;
      const elapsed=((position%cycle)+cycle)%cycle;
      restorationElapsed=elapsed;
      const extraElapsed=Math.min(studyExtra,Math.max(0,elapsed-midpoint));
      const afterStudy=elapsed-extraElapsed;
      const greenWallElapsed=Math.min(chapterLength*wallDurationFactor,Math.max(0,afterStudy-2*chapterLength));
      const routeTime=afterStudy-greenWallElapsed*(1-1/wallDurationFactor);
      const scene=Math.min(restorationChapters.length-1,Math.floor(routeTime/chapterLength));
      const local=(routeTime-scene*chapterLength)/(scene===3?arDurationFactor:1);
      const tick=still&&!drag?42:cameraTime(local)/movementLength*83;
      const birdWatching=scene===0&&local>=midpoint&&local<midpoint+pauseLength;
      const studyProgress=Math.max(0,Math.min(1,(elapsed-midpoint)/(studyExtra+pauseLength)));
      const reportEnd=.16;
      const overlayEnd=.52;
      const reportProgress=studyProgress<overlayEnd
        ? .4+.2*(studyProgress-reportEnd)/(overlayEnd-reportEnd)
        : .6+.4*(studyProgress-overlayEnd)/(1-overlayEnd);
      const approachProgress=Math.max(0,(local/midpoint-.12)/.88);
      const brownfieldStage=scene===0
        ?local<midpoint?.2*approachProgress:studyProgress<reportEnd?.2+studyProgress/reportEnd*.2:reportProgress
        :null;
      if(scene!==previous){
        const [heading,claim,key,caption]=restorationChapters[scene];
        restorationDetail.style.opacity='1';
        restorationHeading.textContent=heading;
        if(restorationHeading.dataset){
          if(scene===2)restorationHeading.dataset.wrap='';
          else delete restorationHeading.dataset.wrap;
        }
        restorationClaim.textContent=claim;
        restorationKey.textContent=key;
        restorationCaption.textContent=caption;
        restorationDetail.setAttribute('aria-label',caption);
        if(scene!==0)drawPixelLab(detailPainter,scene,scene===2?57:0,true);
        previousNarration=-1;
        previous=scene;
        previousTick=-1;
      }
      if(scene===0){
        const stops=[0,.2,.4,.6,.8,1];
        const step=still&&!drag?4:Math.min(4,Math.floor(brownfieldStage*5));
        const transitioning=(!still||drag)&&brownfieldStage<.6;
        if(transitioning||wasRadarTransitioning)drawPixelLab(detailPainter,scene,(elapsed%1600)/1600*83,true,0,brownfieldStage);
        if(step!==previousNarration){
          if(!transitioning)drawPixelLab(detailPainter,scene,still?83:0,true,0,stops[step]);
          restorationCaption.textContent=['Soil sampling · site conditions','Soil radar · site conditions','Radar overlay · plant and soil profiles','Existing site → proposed planting','Proposed planting · design visualization'][step];
          restorationDetail.setAttribute('aria-label',restorationCaption.textContent);
          previousNarration=step;
        }
        if(step>=3&&!still)drawPixelLab(detailPainter,scene,Math.min(1,(brownfieldStage-.6)/.25)*83,true,0,stops[step]);
        wasRadarTransitioning=transitioning;
      }
      const blend=Math.max(0,Math.min(1,local/300,(chapterLength-local)/380));
      restorationPanel.style.opacity=still||drag?1:blend*blend*(3-2*blend);
      const birdFrame=still&&!drag?0:Math.floor(now/32);
      if(birdFrame!==previousBirdFrame || ((still||drag) && tick!==previousTick)){
        if(scene===2&&!still&&previousTick>=0)drawPixelLab(detailPainter,scene,(elapsed%1800)/1800*83,true);
        if(scene===1&&!still&&previousTick>=0)drawPixelLab(detailPainter,scene,local/chapterLength*83,true);
        if(scene===3&&!still&&previousTick>=0)drawPixelLab(detailPainter,scene,local/chapterLength*83,true);
        const birdProgress=scene===0?tick/83:local/chapterLength;
        drawPixelLab(painter,scene,tick,false,still&&!drag?.48:birdProgress,brownfieldStage,birdWatching);
        previousTick=tick;
        previousBirdFrame=birdFrame;
      }
      if(restorationPaused&&!drag)return;
      if(still&&!drag){
        terrainTimeout=setTimeout(()=>{terrainAnimation=requestAnimationFrame(frame);},chapterLength);
      }else{
        terrainAnimation=requestAnimationFrame(frame);
      }
    }
    terrainAnimation=requestAnimationFrame(frame);
  }
  pixelStage.addEventListener('pointerdown',event=>{
    if(selected!==1 || drag || event.button!==0)return;
    drag={id:event.pointerId,x:event.clientX,start:restorationElapsed,position:restorationElapsed,moved:false};
    pixelStage.setPointerCapture(event.pointerId);
    if(reduceMotion.matches||restorationPaused){
      cancelAnimationFrame(terrainAnimation);
      clearTimeout(terrainTimeout);
      playPixelLab(restorationElapsed);
    }
  });
  pixelStage.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const distance=drag.x-event.clientX;
    if(Math.abs(distance)>=5)drag.moved=true;
    if(drag.moved)drag.position=drag.start+distance*21;
  });
  function endDrag(event){
    if(drag?.id!==event.pointerId)return;
    const position=drag.position;
    if(event.type==='pointerup'&&!drag.moved)restorationPaused=!restorationPaused;
    drag=null;
    restorationElapsed=position;
    cancelAnimationFrame(terrainAnimation);
    clearTimeout(terrainTimeout);
    if(selected===1)playPixelLab(position);
  }
  pixelStage.addEventListener('pointerup',endDrag);
  pixelStage.addEventListener('pointercancel',endDrag);
  pixelStage.addEventListener('lostpointercapture',endDrag);
  function showPhoto(index){
    const event=data.vegas.events[index];
    dialog.querySelector('.photo-content').innerHTML='<h2 id="photo-title">'+event.title+'</h2><p>'+event.location+'</p><img src="'+event.image+'" alt="'+event.alt+'"><p>'+event.credit+' · <a href="'+event.source+'" target="_blank" rel="noopener">Photo source</a>'+event.license+'</p>';
    dialog.showModal();
  }
  function crowdTarget(event){
    const rect=canvas.getBoundingClientRect();
    const x=event.clientX-rect.left,y=event.clientY-rect.top;
    return terrainPlayback.targets?.find(node=>Math.hypot(x-node.x,y-node.y)<=15
      ||(Math.abs(x-node.x)<=node.halfWidth&&y>=node.y-31&&y<=node.y-10));
  }
  function showCrowdTopic(index){
    if(terrainPlayback.hoveredTopic===index)return;
    terrainPlayback.hoveredTopic=index;
    const [heading,claim,copy,steps=crowdWorkflow]=crowdTopicDetails[index]??crowdSummary;
    const labels=index==null?['Data','Analysis','Output']:['Data','Framework','Method'];
    const panel=app.querySelector('.crowd-panel');
    const accent=terrainPlayback.targets?.find(node=>node.index===index)?.color;
    if(accent){
      panel.dataset.topic=String(index);
      panel.style.setProperty('--crowd-accent',accent);
    }else{
      delete panel.dataset.topic;
      panel.style.removeProperty('--crowd-accent');
    }
    app.querySelector('.crowd-heading').textContent=heading;
    app.querySelector('.crowd-claim').textContent=claim;
    app.querySelector('.crowd-copy').textContent=copy;
    app.querySelector('.crowd-method').innerHTML=steps.map((step,i)=>'<li><strong>'+labels[i]+'</strong>'+step+'</li>').join('');
  }
  canvas?.addEventListener('pointermove',event=>{
    if(selected===2&&!mapDrag&&event.pointerType!=='touch')showCrowdTopic(crowdTarget(event)?.index);
  });
  canvas?.addEventListener('pointerleave',()=>{
    if(selected===2)showCrowdTopic(undefined);
  });
  canvas?.addEventListener('pointerdown',event=>{
    if(selected===1||event.button!==0||mapDrag)return;
    ignoreMapClick=false;
    mapDrag={id:event.pointerId,start:event.clientX,last:event.clientX};
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas?.addEventListener('pointermove',event=>{
    if(mapDrag?.id!==event.pointerId)return;
    if(!terrainPlayback.dragging&&Math.abs(event.clientX-mapDrag.start)<5)return;
    terrainPlayback.dragging=true;
    if(selected===2)showCrowdTopic(undefined);
    terrainPlayback.seek?.((mapDrag.last-event.clientX)*.026);
    mapDrag.last=event.clientX;
  });
  function endMapDrag(event){
    if(mapDrag?.id!==event.pointerId)return;
    ignoreMapClick=terrainPlayback.dragging;
    terrainPlayback.dragging=false;
    mapDrag=null;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas?.addEventListener(event,endMapDrag);
  canvas?.addEventListener('click',event=>{
    if(selected!==0&&selected!==2)return;
    if(ignoreMapClick){ignoreMapClick=false;return;}
    if(selected===2&&crowdTarget(event))return;
    terrainPlayback.paused=!terrainPlayback.paused;
    if(selected!==0||!terrainPlayback.paused)return;
    const rect=canvas.getBoundingClientRect();
    const x=event.clientX-rect.left;
    const y=event.clientY-rect.top;
    const index=pins.findIndex(([px,py])=>Math.hypot(x-px,y-py)<15);
    if(index>=0)showPhoto(index);
  });
  function redraw(){
    cancelAnimationFrame(terrainAnimation);
    clearTimeout(terrainTimeout);
    if(selected===1){
      playPixelLab();
      return;
    }
    if(!canvas) return;
    drawTerrain(canvas,selected,(time,points)=>{
      pins=points;
      showCutaway(time);
    },terrainPlayback);
  }
  let selected = -1;
  function select(index) {
    if (index === selected) return;
    drag=null;
    restorationPaused=false;
    terrainPlayback.paused=false;
    if(selected===2)showCrowdTopic(undefined);
    terrainPlayback.dragging=false;
    mapDrag=null;
    selected = index;
    pixel.hidden=index!==1;
    app.querySelector('.home').dataset.theme=['climate','restoration',''][index];
    links.forEach((link,i) => link.dataset.active = i === index);
    panel.hidden=index!==0;
    const crowdPanel=app.querySelector('.crowd-panel');
    if(crowdPanel)crowdPanel.hidden=index!==2;
    cutaway.hidden=index!==0;
    if(index!==0)showCutaway(-1);
    if(canvas)canvas.style.pointerEvents=index===1?'none':'auto';
    redraw();
  }
  links.forEach((link,index) => {
    link.addEventListener('pointerenter', () => select(index));
    link.addEventListener('focus', () => select(index));
  });
  diagramObserver = new ResizeObserver(() => {
    if (!canvas.isConnected || selected < 0 || selected===1) return;
    redraw();
  });
  if(canvas) diagramObserver.observe(canvas);
  select(0);
}
function render() {
  cancelAnimationFrame(terrainAnimation);
  clearTimeout(terrainTimeout);
  diagramObserver?.disconnect();
  teachingHeaderObserver?.disconnect();
  const [key,subject] = location.hash.slice(1).split('/');
  if(key==='teaching' && subject && renderTeachingProject(subject))return;
  if(key==='design' && subject && renderDesignProject(subject))return;
  if(key==='paper' && Object.hasOwn(data.paperDetails,subject)){
    renderPaper(subject);
    return;
  }
  if(key==='research'){
    if (plantingComparison && !plantingComparison.getAttribute('src')) plantingComparison.src = 'section-preview-restoration.png';
    researchOverview();
    document.title = 'Research | Xiwei Shen';
    return;
  }
  const theme = data.themes.find(item => item.id === key);
  if (!theme && !Object.hasOwn(data.pages,key)) {
    home();
    document.title = 'Xiwei Shen | Landscape Architecture';
    return;
  }
  const back = '<a class="back" href="#' + (theme ? 'research' : 'home') + '">Go Back</a>';
  let title, body;
  if(theme) {
    title = theme.short;
    body = block('Publications',paperGrid(theme.papers),'research');
  } else {
    title = data.pages[key].title;
    body = data.pages[key].body;
    if(key==='design') body = designProjectGroups();
    if(key==='teaching') body = teachingProjectGroups();
  }
  const contact=theme||key==='about'||key==='design'?'':'<footer><a href="mailto:xiwei.shen@unlv.edu">xiwei.shen@unlv.edu</a></footer>';
  const focusNumber = theme ? data.themes.indexOf(theme)+1 : 0;
  const number = focusNumber ? '<span class="focus-number">'+focusNumber+'</span>' : '';
  let pageNav = back;
  if(theme){
    const next = data.themes[data.themes.indexOf(theme)+1];
    const nextLink = next ? '<a class="focus-next" href="#'+next.id+'">Next Research Focus</a>' : '';
    pageNav = '<nav class="focus-page-nav" aria-label="Research focus navigation">'+back+nextLink+'</nav>';
  }
  const pageClass=theme ? ' focus-page' : (key==='teaching'||key==='design' ? ' portfolio-index' : '');
  app.innerHTML = '<article class="page' + pageClass + '">' + pageNav + '<h1>' + number + title + '</h1>' + body + contact + '</article>';
  document.title = title.replace('&amp;', '&') + ' | Xiwei Shen';
  const subsection = location.hash.split('/')[1];
  const target = subsection && document.getElementById(subsection);
  if(target) target.scrollIntoView();
}
const siteDesert=document.getElementById('site-desert');
if(siteDesert)siteDesert.innerHTML=document.getElementById('desert-landscape').innerHTML;
const desertIntro=document.getElementById('desert-intro');

let introExitTimer;
function renderLocation(){
  clearTimeout(introExitTimer);
  render();
  if(!desertIntro?.showModal)return;
  if(!location.hash || location.hash==='#home'){
    desertIntro.classList.remove('is-leaving');
    if(!desertIntro.open)desertIntro.showModal();
  }else if(desertIntro.open){
    if(reduceMotion.matches){desertIntro.close();return;}
    desertIntro.classList.add('is-leaving');
    introExitTimer=setTimeout(()=>desertIntro.close(),550);
  }
}
addEventListener('click',event=>{
  if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
  if(event.target.closest?.('[data-enlarge-certificate]')){
    const dialog=app.querySelector('.certificate-dialog');
    if(dialog?.showModal){
      event.preventDefault();
      dialog.showModal();
      return;
    }
  }
  const link=event.target.closest?.('a[href^="#"]');
  if(!link || link.target || link.hasAttribute('download'))return;
  if(link.classList.contains('back') && history.state?.xiweiInternalNavigation){
    event.preventDefault();
    history.back();
    return;
  }
  if(!link.hash || link.hash===location.hash)return;
  event.preventDefault();
  history.pushState({xiweiInternalNavigation:true},'',link.hash);
  window.scrollTo(0,0);
  renderLocation();
});
addEventListener('hashchange',()=>{
  window.scrollTo(0,0);
  renderLocation();
});
renderLocation();
