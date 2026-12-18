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
.catch(function(error){console.log("Camera error: ", error);})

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
    if (results.multiHandLandmarks && results.multiHandLandmarks.length>0){
        let hand= results.multiHandLandmarks[0];
        let finger = hand[8];
        let x = (1-finger.x) * window.innerWidth;
        let y = finger.y *window.innerHeight;
        document.getElementById("cursor").style.left = x+"px";
        document.getElementById("cursor").style.top = y+"px";
        points.push({x:x, y:y, life:1});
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
        }

        if (pinchAmount > 0.45 && pinching){
            pinching = false;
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