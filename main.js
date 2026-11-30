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
hands.onResults(function(results){
    if (results.multiHandLandmarks.length >0){
        let hand= results.multiHandLandmarks[0];
        let finger = hand[8];
        let x = (1-finger.x) * window.innerWidth;
        let y = finger.y *window.innerHeight;
        document.getElementById("cursor").style.left = x+"px";
        document.getElementById("cursor").style.top = y+"px";
        let thumb = hand[4];
        let index= hand[8];
        let distance = Math.hypot(thumb.x-index.x, thumb.y-index.y);

        if (distance<0.05 && !pinching){
            pinching = true;
            let card = document.querySelector(".game-card");
            let bounds = card.getBoundingClientRect();
            if (x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) {
                document.getElementById("play-button").click();
            }
        }
        if (distance > 0.08) {
            pinching = false;
        }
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