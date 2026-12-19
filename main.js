let audio;
let oscillator;
let oscillator2;
let filter;
let gain;
let notes = [
    {name: "C4", freq: 261.63},
    {name : "D4", freq: 293.66},
    {name: "E4", freq: 329.63},
    {name: "G4", freq: 392.00},
    {name: "A4", freq: 440.00},
    {name: "C5", freq: 523.25},
    {name: "D5", freq: 587.33},
    {name: "E5", freq: 659.25},
    {name: "G5", freq: 783.99},
    {name: "A5", freq:880},
]
let trail= document.getElementById("trail");
let ctx = trail.getContext("2d");
let points = [];
let trailHue =190;
function sizeTrail(){
    trail.width =window.innerWidth;
    trail.height = window.innerHeight;
}
sizeTrail();
window.addEventListener("resize", sizeTrail);

let trains = [];
let railMap = document.getElementById("rail-map");
let railCtx = railMap.getContext("2d");
let cities = {
    "Helsinki": [60.17, 24.94],
    "Riihimäki": [60.74, 24.77],
    "Hämeenlinna": [61.00, 24.46],
    "Tampere": [61.50, 23.76],
    "Turku": [60.45, 22.27],
    "Pori": [61.48, 21.80],
    "Seinäjoki": [62.79, 22.84],
    "Vaasa": [63.10, 21.62],
    "Kokkola": [63.84, 23.13],
    "Oulu": [65.01, 25.47],
    "Kemi": [65.74, 24.56],
    "Kolari": [67.33, 23.79],
    "Rovaniemi": [66.50, 25.73],
    "Kemijärvi": [66.71, 27.43],
    "Lahti": [60.98, 25.66],
    "Kouvola": [60.87, 26.70],
    "Lappeenranta": [61.06, 28.19],
    "Imatra": [61.19, 28.77],
    "Joensuu": [62.60, 29.76],
    "Mikkeli": [61.69, 27.27],
    "Pieksämäki": [62.30, 27.13],
    "Jyväskylä": [62.24, 25.75],
    "Kuopio": [62.89, 27.68],
    "Iisalmi": [63.56, 27.19],
    "Kajaani": [64.22, 27.73]
};
let instruments = {
    bass: {color: "#d64550", on: true},
    drums: {color:"#3f8f5f", on: true},
    keys: {color: "#3b78c2", on: true},
    pads: {color: "#8a63b8", on:true},
    bells: {color: "#e09a2b", on: true}
};
let railLines = [
    {inst: "bass", stops: ["Helsinki", "Riihimäki", "Hämeenlinna", "Tampere", "Seinäjoki", "Kokkola", "Oulu", "Kemi", "Rovaniemi", "Kemijärvi"]},
    {inst: "bass", stops: ["Kemi", "Kolari"]},
    {inst: "keys", stops: ["Turku", "Tampere", "Jyväskylä", "Pieksämäki"]},
    {inst:"keys", stops: ["Turku", "Helsinki"]},
    {inst: "bells", stops: ["Pori", "Tampere"]},
    {inst: "bells", stops: ["Seinäjoki", "Vaasa"]},
    {inst: "drums", stops: ["Helsinki", "Lahti", "Kouvola", "Lappeenranta", "Imatra", "Joensuu"]},
    {inst: "pads", stops: ["Kouvola", "Mikkeli", "Pieksämäki", "Kuopio", "Iisalmi", "Kajaani", "Oulu"]},
    {inst:"pads", stops: ["Pieksämäki", "Joensuu"]}
];

let minLat = 99;
let maxLat = 0;
let minLon= 99;
let maxLon = 0;
for (let name in cities){
    let c = cities[name];
    if (c[0]<minLat) minLat = c[0];
    if (c[0]>maxLat) maxLat=c[0];
    if (c[1] <minLon) minLon = c[1];
    if (c[1]> maxLon) maxLon = c[1];
}
let bigCities = ["Helsinki", "Tampere", "Turku", "Oulu", "Rovaniemi"];
railMap.width = window.innerWidth;
railMap.height = window.innerHeight;
let geoW = (maxLon-minLon)*0.45;
let geoH = maxLat-minLat;
let mapScale = Math.min((railMap.width - 700)/geoW, (railMap.height-140)/geoH);
let mapLeft = (railMap.width - geoW*mapScale)/2;
let mapTop = (railMap.height - geoH*mapScale)/2;
let mapRight = mapLeft + geoW*mapScale;
let mapBottom= mapTop + geoH*mapScale;

function mapX(lon){
    return mapLeft + (lon-minLon)*0.45*mapScale;
}
function mapY(lat){
    return mapTop+ (maxLat-lat)*mapScale;
}

let seed = 7;
function wobble(){
    seed = (seed*9301 + 49297) % 233280;
    return seed/233280 - 0.5;
}
let inkLines = [];
for (let i=0; i<railLines.length; i++){
    let line = railLines[i];
    let pts = [];
    for (let k=0; k<line.stops.length-1; k++){
        let a = cities[line.stops[k]];
        let b= cities[line.stops[k+1]];
        for (let s=0; s<=6; s++){
            if (k>0 && s==0) continue;
            let f = s/6;
            let px = mapX(a[1]) + (mapX(b[1]) - mapX(a[1]))*f;
            let py= mapY(a[0]) + (mapY(b[0])-mapY(a[0]))*f;
            if (s>0 && s<6){
                px += wobble()*3;
                py += wobble()*3;
            }
            pts.push({x: px, y: py});
        }
    }
    inkLines.push({inst: line.inst, pts: pts});
}

let sweepX = mapLeft;
let railGrab = false;
let bpm = 100;
let step = 15;
let stepStart = 0;
let ripples = [];
let fastestTrain = null;
let lastTrain = null;
let noise;

let song= new Audio();
song.preservesPitch = false;
let targetRate= 1;
let pinchStart= 0;
let songSource;
let bass;
let songFilter;
let songGain;
let analyser;
let beatData;
let beat =0;
let mixVolume =1;

function setupSong(){
    if (!audio){
        audio= new AudioContext();
    }
    audio.resume();
    if (songSource){
        return;
    }
    songSource= audio.createMediaElementSource(song);
    bass= audio.createBiquadFilter();
    bass.type= "lowshelf";
    bass.frequency.value= 200;
    bass.gain.value= 0;
    songFilter = audio.createBiquadFilter();
    songFilter.type = "lowpass";
    songFilter.frequency.value =20000;
    songFilter.Q.value=5;
    songGain = audio.createGain();
    songGain.gain.value =1;
    songSource.connect(bass);
    bass.connect(songFilter);
    songFilter.connect(songGain);
    analyser= audio.createAnalyser();
    analyser.fftSize =256;
    beatData = new Uint8Array(analyser.frequencyBinCount);
    songGain.connect(analyser);
    analyser.connect(audio.destination);
}

let camera = document.getElementById("camera");
navigator.mediaDevices.getUserMedia({video:true})
.then(function(stream){camera.srcObject=stream;})
.catch(function(error){
    console.log("Camera error: ", error);
    document.getElementById("home-hint").textContent ="no camera :( allow it in the address bar and reload";
})

let hands = new Hands({
    locateFile: function(file){
        let url= "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/"+file;
        console.log(url);
        return url;
    }
});
hands.setOptions({
    maxNumHands:1,
    modelComplexity:0,
    minDetectionConfidence:0.7,
    minTrackingConfidence:0.7
});
let pinching = false;
let handReady =false;

function startNote(){
    if (!audio || oscillator){
        return;
    }
    oscillator = audio.createOscillator();
    oscillator.type = "triangle"
    oscillator2 = audio.createOscillator();
    oscillator2.type = "sawtooth";
    oscillator.detune.value = 8;
    filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value=1200;
    gain = audio.createGain();
    gain.gain.value =0;
    gain.gain.setTargetAtTime(0.15, audio.currentTime, 0.01);
    oscillator.connect(filter);
    oscillator2.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator2.start();
}

function stopnote(){
    if (oscillator){
        gain.gain.setTargetAtTime(0, audio.currentTime, 0.05);
        oscillator.stop(audio.currentTime + 0.3);
        oscillator2.stop(audio.currentTime + 0.3);
        oscillator= null;
        oscillator2 = null;
    }
}
hands.onResults(function(results){
    if (!handReady){
        handReady = true;
        document.getElementById("home-hint").textContent = "click anywhere once to turn on sound, then use your hand";
    }
    if (results.multiHandLandmarks && results.multiHandLandmarks.length>0){
        let hand= results.multiHandLandmarks[0];
        let finger = hand[8];
        let x = (1-finger.x) * window.innerWidth;
        let y = finger.y *window.innerHeight;
        document.getElementById("cursor").style.left = x+"px";
        document.getElementById("cursor").style.top = y+"px";
        points.push({x:x, y:y, life:1});
        let hoverButtons = document.querySelectorAll("button");
        hoverButtons.forEach(function(button){
            let b= button.getBoundingClientRect();
            if (x>= b.left-40 && x <= b.right+40 && y >= b.top -40 && y<= b.bottom+40 && b.width>0){
                button.classList.add("hovered");
            }else{
                button.classList.remove("hovered");
            }
        });
        let thumb = hand[4];
        let index= hand[8];
        let distance = Math.hypot(thumb.x-index.x, thumb.y-index.y);
        let wrist = hand[0];
        let palm = hand[9];
        let handSize = Math.hypot(wrist.x - palm.x, wrist.y-palm.y);
        let pinchAmount =  distance/handSize;
        let others= [hand[12], hand[16], hand[20]];
        let othersTotal= 0;
        for (let i=0; i<others.length; i++){
            othersTotal += Math.hypot(others[i].x -palm.x, others[i].y -palm.y);
        }
        let othersOpen = (othersTotal/others.length)/handSize;

        if (pinchAmount < 0.3 && othersOpen>0.6 && !pinching){
            pinching = true;
            popRing(x, y);
            document.getElementById("cursor").classList.add("pinched");
            let clickedButton= false;
            let buttons = document.querySelectorAll("button");
            buttons.forEach(function(button){
                let bounds = button.getBoundingClientRect();
                let padding = 40;
                if (x >= bounds.left -padding && x<=bounds.right + padding && y>= bounds.top - padding && y<= bounds.bottom +padding && bounds.width>0 && bounds.height > 0){
                    button.click();
                    clickedButton = true;
                }
            });
            let game = document.getElementById("aura-game");
            if (!clickedButton && game.style.display !== "none"){
                startNote();
            }

            let mix= document.getElementById("mix-game");
            if (!clickedButton &&  mix.style.display !== "none" && song.src){
                pinchStart = performance.now();
            }

            let rail = document.getElementById("rail-game");
            if (!clickedButton && rail.style.display !== "none"){
                railGrab = true;
            }
        }

        if (pinchAmount > 0.45 && pinching){
            pinching = false;
            railGrab = false;
        document.getElementById("cursor").classList.remove("pinched");
            if (pinchStart >0){
                let held = performance.now() - pinchStart;
                if (held<300){
                    if (song.paused){
                        song.play();
                        document.getElementById("mix-status").textContent = "Playing";
                    }else{
                        song.pause();
                        document.getElementById("mix-status").textContent ="Paused";
                    }
                }
                targetRate =1;
                pinchStart = 0;
            }
            stopnote();
            let visual = document.getElementById("sound-visual");
            visual.style.transform ="";
            visual.style.boxShadow = "";
            visual.style.background= "";
            visual.style.filter = "";            
        }

        let mixScreen = document.getElementById("mix-game");
        if (mixScreen.style.display !== "none" && songSource){
            let tips = [hand[8], hand[12], hand[16], hand[20]];
            let total= 0;
            for (let i=0; i<tips.length; i++){
                total += Math.hypot(tips[i].x-palm.x, tips[i].y-palm.y);
            }
            let openness = (total/tips.length)/handSize;
            let volume= (openness-0.4)/0.5;
            if (volume<0) volume=0;
            if (volume>1) volume=1;
            songGain.gain.setTargetAtTime(volume, audio.currentTime, 0.1);
            let up =1-palm.y;
            if ( up<0) up=0;
            if (up>1) up = 1;
            let cutoff = 200 * Math.pow(100, up);
            songFilter.frequency.setTargetAtTime(cutoff, audio.currentTime, 0.1);
            let mixVisual= document.getElementById("mix-visual");
            mixVisual.style.filter = "brightness(" + (0.5 + up)+ ")";
            mixVolume = volume;
            if (!song.paused){
                document.getElementById("mix-status").textContent = "Volume "+ Math.round(volume*100) + "%  Filter " + Math.round(up*100) + "%";
            }

            if (pinchStart > 0 &&!song.paused && performance.now() - pinchStart>300){
                targetRate=0.4;
                document.getElementById("mix-status").textContent = "Slow-mo";
            }
        }

        let railScreen = document.getElementById("rail-game");
        if (railScreen.style.display !== "none"){
            if (railGrab){
                let gx = x;
                if (gx<mapLeft) gx = mapLeft;
                if (gx> mapRight-1) gx=mapRight-1;
                sweepX = gx;
            }else{
                let up = 1-palm.y;
                if (up<0) up=0;
                if (up >1) up = 1;
                bpm = Math.round(70 + up*70);
            }
        }
        if (pinching && oscillator && audio){
            let height = 1-finger.y;
            let noteIndex = Math.floor(height*notes.length);
            if (noteIndex <0) noteIndex = 0;
            if (noteIndex> notes.length - 1) noteIndex = notes.length - 1;
            let note = notes[noteIndex];
            oscillator.frequency.setTargetAtTime(note.freq, audio.currentTime, 0.02);
            oscillator2.frequency.setTargetAtTime(note.freq, audio.currentTime, 0.02);
            let side = 1-finger.x;
            let brightness = 400 + side * 3600;
            filter.frequency.setTargetAtTime(brightness, audio.currentTime, 0.05);
            document.getElementById("note-name").textContent = note.name;
            let amount= noteIndex / (notes.length - 1);
            let visual = document.getElementById("sound-visual");
            let size = 1 + amount * 0.75;
            let glow = 20 + amount *50;
            let hue = 190 - amount * 100;
            trailHue=hue;
            visual.style.transform = "scale(" + size + ")";
            visual.style.boxShadow = "0 0 " + glow + "px hsl(" + hue + ", 100%, 65%)";
            visual.style.background = "hsla("+ hue + ", 100%, 65%, 0.25)";
            visual.style.filter = "brightness("+ (0.6 + side * 0.8) + ")";
        }
        
    
    }
    else{
        if(pinching){
            pinching=false;
            stopnote();
        }
        targetRate =1;
        pinchStart =0;
                document.getElementById("cursor").classList.remove("pinched");
                railGrab= false;
    }
});

async function detectHand(){
    await hands.send({image:camera});
    requestAnimationFrame(detectHand);
}
camera.onloadeddata = function() {detectHand();}

document.getElementById("play-button").addEventListener("click", function(){
    document.getElementById("home").style.display = "none";
    document.getElementById("aura-game").style.display = "block";
});

document.getElementById("back-button").addEventListener("click", function(){
    document.getElementById("aura-game").style.display = "none";
    document.getElementById("home").style.display = "flex";
});

document.getElementById("sound-button").addEventListener("click", function(){
    if (!audio){
        audio= new AudioContext();
    }
    audio.resume();
    document.getElementById("note-name").textContent = "sound is ready";
});

document.getElementById("mix-button").addEventListener("click", function(){
    document.getElementById("home").style.display ="none";
    document.getElementById("mix-game").style.display = "block";
});

document.getElementById("mix-back-button").addEventListener("click", function(){
    song.pause();
    document.getElementById("mix-game").style.display ="none";
    document.getElementById("home").style.display ="flex";
});

document.getElementById("import-button").addEventListener("click", function(){
    setupSong();
    document.getElementById("song-file").click();
});

document.getElementById("song-file").addEventListener("change", function(){
    let file= this.files[0];
    if (!file){
        return
    }
    song.src=URL.createObjectURL(file);
    document.getElementById("song-name").textContent= file.name;
    document.getElementById("mix-status").textContent = "Pinch to play";
});

function drawTrail(){
    ctx.clearRect(0,0,trail.width, trail.height);
    for (let i=0; i<points.length; i++){
        points[i].life -= 0.04;
    }
    points= points.filter(function(p){return p.life>0;});
    for (let i=1; i<points.length; i++){
        let a= points[i-1];
        let b=points[i];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineWidth= (14+ beat*12) *b.life;
        ctx.lineCap= "round";
        ctx.strokeStyle = "hsla("+ trailHue+ ", 100%, 65%, "+ b.life + ")";
        ctx.shadowBlur= 20+ beat * 40;
        ctx.shadowColor= "hsl(" +trailHue + ", 100%, 65%)";
        ctx.stroke();
    }
    requestAnimationFrame(drawTrail);
}
drawTrail();

function updateSpeed(){
    let diff = targetRate -song.playbackRate;
    if (Math.abs(diff) >0.001){
        song.playbackRate += diff *0.08;
    }
    requestAnimationFrame(updateSpeed);
}
updateSpeed();


function pulse(){
    if (analyser && !song.paused){
        analyser.getByteFrequencyData(beatData);
        let bassTotal= 0;
        for (let i=0; i<4; i++){
            bassTotal += beatData[i];
        }
        let bassLevel = bassTotal/4/255;
        beat = (bassLevel- 0.5)*2;
        if (beat<0) beat=0;
    }else{
        beat = beat*0.9;
    }
    let mixVisual = document.getElementById("mix-visual");
    mixVisual.style.transform = "scale(" + (0.7 + mixVolume*0.6 + beat*0.4) + ")";
    mixVisual.style.boxShadow ="0 0 " + (20+ beat*80) + "px hsl(190, 100%, 65%)";
    requestAnimationFrame(pulse);
}
pulse();


document.addEventListener("click", function(){
    if (!audio){
        audio= new AudioContext();
    }
    audio.resume();
});
document.addEventListener("keydown", function(){
    if (!audio){
        audio = new AudioContext();
    }
    audio.resume();
});


function popRing(x, y){
    let ring= document.createElement("div");
    ring.className = "ring";
    ring.style.left = x+"px";
    ring.style.top =y + "px";
    document.body.appendChild(ring);
    setTimeout(function(){
        ring.remove();
    }, 400);
}

function segDist(px, py, ax, ay, bx, by){
    let dx = bx-ax;
    let dy= by-ay;
    let f = ((px-ax)*dx + (py-ay)*dy)/(dx*dx + dy*dy);
    if (f<0) f=0;
    if (f>1) f = 1;
    return Math.hypot(px - (ax+dx*f), py-(ay+dy*f));
}

function loadTrains(){
    fetch("https://rata.digitraffic.fi/api/v1/train-locations/latest/")
    .then(function(response){return response.json();})
    .then(function(data){
        let old = {};
        for (let i=0; i<trains.length; i++){
            old[trains[i].trainNumber] = trains[i];
        }
        let moving = 0;
        fastestTrain = null;
        for (let i=0; i<data.length; i++){
            let t = data[i];
            t.lon = t.location.coordinates[0];
            t.lat= t.location.coordinates[1];
            t.flash = 0;
            t.dx = -1;
            t.dy =0;
            let o = old[t.trainNumber];
            if (o){
                t.flash = o.flash;
                t.dx = o.dx;
                t.dy = o.dy;
                let mx = (t.lon - o.lon)*0.45;
                let my= o.lat - t.lat;
                let d = Math.hypot(mx, my);
                if (d>0){
                    t.dx = mx/d;
                    t.dy = my/d;
                }
            }
            let best = 99999;
            t.inst = "bass";
            for (let k=0; k<railLines.length; k++){
                let stops = railLines[k].stops;
                for (let s=0; s<stops.length-1; s++){
                    let a = cities[stops[s]];
                    let b = cities[stops[s+1]];
                    let d = segDist(mapX(t.lon), mapY(t.lat), mapX(a[1]), mapY(a[0]), mapX(b[1]), mapY(b[0]));
                    if (d<best){
                        best = d;
                        t.inst = railLines[k].inst;
                    }
                }
            }
            if (t.speed>0) moving++;
            if (!fastestTrain || t.speed > fastestTrain.speed) fastestTrain = t;
        }
        trains = data;
        document.getElementById("rail-status").textContent = trains.length + " musicians on stage right now";
        document.getElementById("rail-moving").textContent = moving + " trains moving";
        if (fastestTrain){
            document.getElementById("rail-fastest").textContent = "fastest: no. " + fastestTrain.trainNumber + ", " + fastestTrain.speed + " km/h";
        }
    })
    .catch(function(error){
        console.log("Train error: ", error);
        document.getElementById("rail-status").textContent ="couldn't load the trains :(";
    });
}

setInterval(function(){
    if (document.getElementById("rail-game").style.display !== "none"){
        loadTrains();
    }
}, 10000);

function trainSpot(train){
    return {x: mapX(train.lon), y: mapY(train.lat)};
}

function noteFor(lat){
    let i = Math.floor((lat-minLat)/(maxLat-minLat) * notes.length);
    if (i<0) i = 0;
    if (i > notes.length-1) i= notes.length-1;
    return notes[i].freq;
}

function out(node, pan){
    let p = audio.createStereoPanner();
    p.pan.value = pan;
    node.connect(p);
    p.connect(audio.destination);
}

function panFor(lon){
    let pan = ((lon-minLon)/(maxLon-minLon)*2 - 1)*0.8;
    if (pan<-1) pan=-1;
    if (pan > 1) pan = 1;
    return pan;
}

function getNoise(){
    if (!noise){
        noise = audio.createBuffer(1, audio.sampleRate*0.5, audio.sampleRate);
        let d = noise.getChannelData(0);
        for (let i=0; i<d.length; i++){
            d[i] = Math.random()*2 - 1;
        }
    }
    return noise;
}

function playKick(){
    let o = audio.createOscillator();
    let g= audio.createGain();
    let t = audio.currentTime;
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t+0.15);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g);
    out(g, 0);
    o.start();
    o.stop(t+0.3);
}

function playHat(loud){
    let n = audio.createBufferSource();
    let f = audio.createBiquadFilter();
    let g = audio.createGain();
    let t= audio.currentTime;
    n.buffer = getNoise();
    f.type = "highpass";
    f.frequency.value = 7000;
    g.gain.setValueAtTime(0.06 + loud*0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t+0.05);
    n.connect(f);
    f.connect(g);
    out(g, 0.3);
    n.start();
    n.stop(t + 0.06);
}

function playSnare(){
    let n = audio.createBufferSource();
    let f = audio.createBiquadFilter();
    let g = audio.createGain();
    let t= audio.currentTime;
    n.buffer = getNoise();
    f.type ="bandpass";
    f.frequency.value = 1800;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t+0.18);
    n.connect(f);
    f.connect(g);
    out(g, 0);
    n.start();
    n.stop(t+0.2);
}

function playBass(freq){
    let o = audio.createOscillator();
    let f= audio.createBiquadFilter();
    let g = audio.createGain();
    let t = audio.currentTime;
    o.type = "sawtooth";
    o.frequency.value = freq/2;
    f.type = "lowpass";
    f.frequency.value = 500;
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(f);
    f.connect(g);
    out(g, 0);
    o.start();
    o.stop(t+0.35);
}

function playKeys(freq, pan, loud){
    let o = audio.createOscillator();
    let g = audio.createGain();
    let t = audio.currentTime;
    o.type = "triangle";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.06 + loud*0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t+0.7);
    o.connect(g);
    out(g, pan);
    o.start();
    o.stop(t + 0.7);
}

function playBell(freq, pan){
    let o = audio.createOscillator();
    let o2= audio.createOscillator();
    let g = audio.createGain();
    let t = audio.currentTime;
    o.frequency.value = freq*2;
    o2.frequency.value = freq*2*2.76;
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t+1.5);
    o.connect(g);
    o2.connect(g);
    out(g, pan);
    o.start();
    o2.start();
    o.stop(t+1.5);
    o2.stop(t + 1.5);
}

function playPad(freqs){
    let t = audio.currentTime;
    for (let i=0; i<freqs.length; i++){
        let o = audio.createOscillator();
        let g= audio.createGain();
        o.type = "sine";
        o.frequency.value = freqs[i];
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.05, t + 0.6);
        g.gain.linearRampToValueAtTime(0.001, t+2.4);
        o.connect(g);
        out(g, i - 1);
        o.start();
        o.stop(t + 2.5);
    }
}

function hit(train){
    train.flash = 1;
    lastTrain = train;
    let spot = trainSpot(train);
    ripples.push({x: spot.x, y: spot.y, r: 5, life: 1});
}

function playStep(s){
    let colW = (mapRight-mapLeft)/16;
    let x0 = mapLeft + s*colW;
    let x1 = x0 + colW;
    let groups = {bass: [], drums: [], keys: [], pads: [], bells: []};
    let drumTotal = 0;
    let padTrains = [];
    for (let i=0; i<trains.length; i++){
        let t = trains[i];
        let spot = trainSpot(t);
        if (spot.x >= x0 && spot.x < x1){
            groups[t.inst].push(t);
        }
        if (t.inst == "drums" && t.speed > 0) drumTotal++;
        if (t.inst=="pads" && t.speed>0) padTrains.push(t);
    }

    if (instruments.drums.on){
        if (s%4 == 0 && audio) playKick();
        if ((s==4 || s==12) && drumTotal>0 && audio) playSnare();
        if (groups.drums.length>0){
            if (audio) playHat(Math.min(1, groups.drums.length/4));
            hit(groups.drums[0]);
        }
    }

    if (instruments.bass.on && groups.bass.length>0 && s%2==0){
        let t = groups.bass[0];
        for (let i=0; i<groups.bass.length; i++){
            if (groups.bass[i].speed > t.speed) t = groups.bass[i];
        }
        if (audio) playBass(noteFor(t.lat));
        hit(t);
    }

    if (instruments.keys.on && groups.keys.length > 0){
        let t = groups.keys[Math.floor(Math.random()*groups.keys.length)];
        if (audio) playKeys(noteFor(t.lat), panFor(t.lon), t.speed/200);
        hit(t);
    }

    if (instruments.bells.on && groups.bells.length>0){
        let t= groups.bells[0];
        if (audio) playBell(noteFor(t.lat), panFor(t.lon));
        hit(t);
    }

    if (instruments.pads.on && (s==0 || s==8) && padTrains.length>0){
        let freqs = [];
        for (let i=0; i<padTrains.length && freqs.length<3; i++){
            let f = noteFor(padTrains[i].lat);
            if (freqs.indexOf(f) < 0) freqs.push(f);
        }
        if (audio) playPad(freqs);
        hit(padTrains[0]);
    }
}

function drawRail(){
    if (document.getElementById("rail-game").style.display !== "none"){
        let now = performance.now();
        let stepMs = 60000/bpm/4;
        let colW = (mapRight-mapLeft)/16;
        if (!railGrab){
            if (now - stepStart >= stepMs){
                stepStart = now;
                step = (step+1)%16;
                playStep(step);
            }
            sweepX = mapLeft + (step + (now-stepStart)/stepMs)*colW;
        }else{
            let col = Math.floor((sweepX - mapLeft)/colW);
            if (col<0) col = 0;
            if (col>15) col=15;
            if (col != step){
                step = col;
                playStep(step);
            }
        }

        railCtx.clearRect(0, 0, railMap.width, railMap.height);
        railCtx.lineCap = "round";
        railCtx.lineJoin ="round";

        railCtx.fillStyle = "rgba(43, 38, 32, 0.05)";
        railCtx.fillRect(mapLeft + step*colW, mapTop - 20, colW, mapBottom - mapTop + 40);

        for (let i=0; i<16; i++){
            let tx = mapLeft + i*colW + colW/2;
            railCtx.beginPath();
            railCtx.moveTo(tx, mapBottom + 30);
            if (i == step){
                railCtx.lineTo(tx, mapBottom + 48);
                railCtx.lineWidth = 3;
                railCtx.strokeStyle = "#2b2620";
            }else{
                railCtx.lineTo(tx, mapBottom + (i%4==0 ? 42 : 38));
                railCtx.lineWidth= 2;
                railCtx.strokeStyle = "rgba(43, 38, 32, 0.35)";
            }
            railCtx.stroke();
        }

        for (let pass=0; pass<2; pass++){
            for (let i=0; i<inkLines.length; i++){
                let line = inkLines[i];
                railCtx.beginPath();
                for (let k=0; k<line.pts.length; k++){
                    let px = line.pts[k].x + pass*1.5;
                    let py = line.pts[k].y - pass;
                    if (k==0){
                        railCtx.moveTo(px, py);
                    }else{
                        railCtx.lineTo(px, py);
                    }
                }
                if (instruments[line.inst].on){
                    railCtx.strokeStyle = instruments[line.inst].color;
                }else{
                    railCtx.strokeStyle = "#c9bfae";
                }
                if (pass==0){
                    railCtx.globalAlpha = 0.9;
                    railCtx.lineWidth= 6;
                }else{
                    railCtx.globalAlpha = 0.35;
                    railCtx.lineWidth = 2;
                }
                railCtx.stroke();
            }
        }
        railCtx.globalAlpha = 1;

        for (let name in cities){
            let c = cities[name];
            let cx = mapX(c[1]);
            let cy= mapY(c[0]);
            let big = bigCities.indexOf(name) >= 0;
            railCtx.beginPath();
            if (big){
                railCtx.arc(cx, cy, 8, 0, Math.PI*2);
            }else{
                railCtx.arc(cx, cy, 5, 0, Math.PI*2);
            }
            railCtx.fillStyle = "#fffaf0";
            railCtx.fill();
            railCtx.strokeStyle ="#2b2620";
            railCtx.lineWidth = 2.5;
            railCtx.stroke();
            railCtx.fillStyle = "#2b2620";
            if (big){
                railCtx.font = "bold 24px Caveat, cursive";
            }else{
                railCtx.font ="18px Caveat, cursive";
                railCtx.fillStyle = "rgba(43, 38, 32, 0.7)";
            }
            railCtx.fillText(name, cx+12, cy+6);
        }

        for (let i=0; i<ripples.length; i++){
            let r = ripples[i];
            r.r += 1.8;
            r.life -= 0.035;
            railCtx.strokeStyle = "rgba(43, 38, 32, " + r.life*0.7 + ")";
            railCtx.lineWidth = 1.5;
            railCtx.beginPath();
            railCtx.arc(r.x, r.y, r.r, 0.2, Math.PI*2 - 0.3);
            railCtx.stroke();
            railCtx.beginPath();
            railCtx.arc(r.x+1, r.y-1, r.r*0.92, 1, Math.PI*1.6);
            railCtx.stroke();
        }
        ripples = ripples.filter(function(r){return r.life>0;});

        for (let i=0; i<trains.length; i++){
            let t = trains[i];
            let spot= trainSpot(t);
            t.flash = t.flash*0.9;
            let hop = t.flash*8;
            let size = 4 + t.speed/50;
            let col = instruments[t.inst].color;
            if (!instruments[t.inst].on) col = "#c9bfae";

            if (t.speed > 60){
                railCtx.strokeStyle = "rgba(43, 38, 32, 0.45)";
                railCtx.lineWidth= 1.5;
                for (let k=-1; k<=1; k++){
                    let sx = spot.x - t.dx*(size+4) - t.dy*k*4;
                    let sy = spot.y - hop - t.dy*(size+4) + t.dx*k*4;
                    let len = 6 + t.speed/30 - Math.abs(k)*3;
                    railCtx.beginPath();
                    railCtx.moveTo(sx, sy);
                    railCtx.lineTo(sx - t.dx*len, sy - t.dy*len);
                    railCtx.stroke();
                }
            }

            railCtx.beginPath();
            railCtx.arc(spot.x, spot.y - hop, size + t.flash*4, 0, Math.PI*2);
            railCtx.fillStyle = col;
            railCtx.fill();
            railCtx.strokeStyle = "#2b2620";
            railCtx.lineWidth = 1.5;
            railCtx.stroke();

            if (t.speed == 0){
                let float = Math.sin(now/600 + i)*3;
                railCtx.font = "14px Caveat, cursive";
                railCtx.fillStyle = "rgba(43, 38, 32, 0.45)";
                railCtx.fillText("z", spot.x + 5, spot.y - 8 + float);
                railCtx.font = "10px Caveat, cursive";
                railCtx.fillText("z", spot.x + 11, spot.y - 15 + float);
            }

            if (t == lastTrain && t.flash > 0.25){
                railCtx.font = "18px Caveat, cursive";
                railCtx.fillStyle = "rgba(43, 38, 32, " + t.flash + ")";
                railCtx.fillText("no. " + t.trainNumber + ", " + t.speed + " km/h", spot.x + 12, spot.y - 14);
            }
        }

        if (fastestTrain){
            let fs = trainSpot(fastestTrain);
            let cy = fs.y - fastestTrain.flash*8 - (4 + fastestTrain.speed/50) - 4;
            railCtx.beginPath();
            railCtx.moveTo(fs.x - 8, cy);
            railCtx.lineTo(fs.x - 9, cy - 10);
            railCtx.lineTo(fs.x - 4, cy - 5);
            railCtx.lineTo(fs.x, cy - 12);
            railCtx.lineTo(fs.x + 4, cy - 5);
            railCtx.lineTo(fs.x + 9, cy - 10);
            railCtx.lineTo(fs.x + 8, cy);
            railCtx.closePath();
            railCtx.fillStyle = "#e09a2b";
            railCtx.fill();
            railCtx.strokeStyle = "#2b2620";
            railCtx.lineWidth= 1.5;
            railCtx.stroke();
        }

        railCtx.strokeStyle = "rgba(43, 38, 32, 0.6)";
        railCtx.lineWidth = railGrab ? 3.5 : 2;
        railCtx.beginPath();
        railCtx.moveTo(sweepX, mapTop - 20);
        railCtx.lineTo(sweepX + 1.5, (mapTop + mapBottom)/2);
        railCtx.lineTo(sweepX - 1, mapBottom + 20);
        railCtx.stroke();
        railCtx.strokeStyle = "rgba(43, 38, 32, 0.25)";
        railCtx.lineWidth = 1;
        railCtx.beginPath();
        railCtx.moveTo(sweepX + 2, mapTop - 16);
        railCtx.lineTo(sweepX + 3, mapBottom + 16);
        railCtx.stroke();

        document.getElementById("rail-clock").textContent = new Date().toLocaleTimeString("en-GB", {timeZone: "Europe/Helsinki", hour: "2-digit", minute: "2-digit"}) + " in Finland";
        document.getElementById("rail-tempo").textContent = "tempo: " + bpm + " bpm";
    }
    requestAnimationFrame(drawRail);
}
drawRail();

document.getElementById("rail-button").addEventListener("click", function(){
    document.getElementById("home").style.display = "none";
    document.getElementById("rail-game").style.display ="block";
    step = 15;
    stepStart = 0;
    loadTrains();
});

document.getElementById("rail-back-button").addEventListener("click", function(){
    document.getElementById("rail-game").style.display = "none";
    document.getElementById("home").style.display= "flex";
});

document.getElementById("inst-bass").addEventListener("click", function(){
    instruments.bass.on = !instruments.bass.on;
    this.classList.toggle("muted");
});
document.getElementById("inst-drums").addEventListener("click", function(){
    instruments.drums.on = !instruments.drums.on;
    this.classList.toggle("muted");
});
document.getElementById("inst-keys").addEventListener("click", function(){
    instruments.keys.on = !instruments.keys.on;
    this.classList.toggle("muted");
});
document.getElementById("inst-pads").addEventListener("click", function(){
    instruments.pads.on = !instruments.pads.on;
    this.classList.toggle("muted");
});
document.getElementById("inst-bells").addEventListener("click", function(){
    instruments.bells.on = !instruments.bells.on;
    this.classList.toggle("muted");
});