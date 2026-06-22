// Simple Slither-like offline game with bots
(function(){
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let W = canvas.width = window.innerWidth;
  let H = canvas.height = window.innerHeight;

  window.addEventListener('resize', ()=>{ W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; });

  // Utility
  function rand(min,max){ return Math.random()*(max-min)+min }
  function dist(a,b){ const dx=a.x-b.x, dy=a.y-b.y; return Math.hypot(dx,dy) }
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)) }

  // Game state
  let running=false;
  let player=null;
  let bots=[];
  let foods=[];
  let entities=[]; // all snakes
  let tick=0;

  const settings={
    botCount:10,
    difficulty:2
  };

  // Snake class
  class Snake{
    constructor(opts){
      this.id = Math.random().toString(36).slice(2,9);
      this.x = opts.x||rand(50,W-50);
      this.y = opts.y||rand(50,H-50);
      this.angle = opts.angle||rand(0,Math.PI*2);
      this.speed = opts.speed||1.2;
      this.color = opts.color||`hsl(${Math.floor(rand(0,360))} 70% 60%)`;
      this.segments = [];
      this.segmentSize = opts.segmentSize||8;
      this.length = opts.length||30; // number of segments
      this.alive = true;
      this.isBot = !!opts.isBot;
      this.turnRate = opts.turnRate || 0.12; // radians per tick
      // initialize segments along angle
      for(let i=0;i<this.length;i++) this.segments.push({x:this.x - Math.cos(this.angle)*i*this.segmentSize, y:this.y - Math.sin(this.angle)*i*this.segmentSize});
      this.score=0;
      this.respawnCooldown=0;
    }

    head(){ return {x:this.segments[0].x, y:this.segments[0].y} }

    update(){
      if(!this.alive){
        if(this.isBot){ this.respawnCooldown--; if(this.respawnCooldown<=0) this.respawn(); }
        return;
      }
      // movement
      // bots will set this.goalAngle externally
      if(this.goalAngle!==undefined){
        let diff = this._angleDiff(this.goalAngle, this.angle);
        this.angle += clamp(diff, -this.turnRate, this.turnRate);
      }
      // move head
      const vx = Math.cos(this.angle)*this.speed;
      const vy = Math.sin(this.angle)*this.speed;
      this.x += vx; this.y += vy;
      // wrap edges
      if(this.x<0) this.x = W; if(this.x>W) this.x=0;
      if(this.y<0) this.y = H; if(this.y>H) this.y=0;
      // insert new head
      this.segments.unshift({x:this.x, y:this.y});
      // keep length
      while(this.segments.length>this.length) this.segments.pop();

      // check food
      for(let i=foods.length-1;i>=0;i--){
        if(dist(this.head(), foods[i]) < this.segmentSize*1.2){
          this.length += 4 + Math.floor(Math.random()*3);
          this.score += 1;
          foods.splice(i,1);
          spawnFood(1);
        }
      }

      // collision with other snakes (head to segment) simple
      for(const s of entities){
        if(s===this || !s.alive) continue;
        // skip small checks for performance
        for(let j=0;j<s.segments.length;j+=2){
          const seg = s.segments[j];
          if(dist(this.head(), seg) < this.segmentSize*0.9){
            // die
            this.die();
            return;
          }
        }
      }
    }

    _angleDiff(a,b){
      let d = a - b;
      while(d > Math.PI) d -= Math.PI*2;
      while(d < -Math.PI) d += Math.PI*2;
      return d;
    }

    die(){
      // drop food along segments
      for(let i=0;i<Math.min(this.segments.length, 60); i+=2){
        const p = this.segments[i];
        foods.push({x:p.x + rand(-4,4), y:p.y + rand(-4,4)});
      }
      this.alive=false;
      this.respawnCooldown = 300 + Math.floor(Math.random()*200);
      this.segments = [];
      this.length = 10;
      this.score = 0;
    }

    respawn(){
      this.x = rand(50,W-50); this.y = rand(50,H-50); this.angle = rand(0,Math.PI*2);
      this.segments = [];
      for(let i=0;i<this.length;i++) this.segments.push({x:this.x - Math.cos(this.angle)*i*this.segmentSize, y:this.y - Math.sin(this.angle)*i*this.segmentSize});
      this.alive = true;
    }

    draw(ctx){
      if(!this.alive) return;
      ctx.fillStyle = this.color;
      for(let i=this.segments.length-1;i>=0;i--){
        const s = this.segments[i];
        const r = this.segmentSize * (1 - i/this.segments.length*0.6);
        ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI*2); ctx.fill();
      }
      // eye
      const hx = this.head().x, hy = this.head().y;
      const ex = hx + Math.cos(this.angle)*this.segmentSize*1.2; const ey = hy + Math.sin(this.angle)*this.segmentSize*1.2;
      ctx.fillStyle='#000'; ctx.beginPath(); ctx.arc(ex,ey,Math.max(2,this.segmentSize*0.4),0,Math.PI*2); ctx.fill();
    }
  }

  // Food spawn
  function spawnFood(n){
    for(let i=0;i<n;i++) foods.push({x:rand(20,W-20), y:rand(20,H-20)});
  }

  // Bot AI: very simple steering
  function updateBots(){
    for(const b of bots){
      if(!b.alive) continue;
      // find nearest food
      let target=null; let td=1e9;
      for(const f of foods){ const d = dist(b.head(),f); if(d<td){ td=d; target=f; } }
      // if a bigger snake is very close, flee
      let danger=null; let dd=1e9;
      for(const s of entities){ if(s===b || !s.alive) continue; if(s.length > b.length*1.2){ const d=dist(b.head(), s.head()); if(d<dd){ dd=d; danger=s; } } }
      let goalAngle = b.angle;
      if(danger && dd < 120){
        // steer away from danger
        const dx = b.x - danger.x, dy = b.y - danger.y; goalAngle = Math.atan2(dy,dx);
      } else if(target){
        goalAngle = Math.atan2(target.y - b.y, target.x - b.x);
      }
      // small random wander influenced by difficulty
      goalAngle += rand(-0.2,0.2) * (1 + (settings.difficulty-2)*0.6);
      b.goalAngle = goalAngle;
      // occasional speed burst
      if(Math.random() < 0.002 * settings.difficulty){ b.speed = 2.2; setTimeout(()=>b.speed=1.2, 300); }
    }
  }

  // Player input
  const keys = {};
  window.addEventListener('keydown', e=>{ keys[e.key]=true; });
  window.addEventListener('keyup', e=>{ keys[e.key]=false; });

  function handlePlayerInput(){
    if(!player || !player.alive) return;
    const left = keys['ArrowLeft']||keys['a']||keys['A'];
    const right = keys['ArrowRight']||keys['d']||keys['D'];
    const up = keys['ArrowUp']||keys['w']||keys['W'];
    // basic steering: left/right rotate, up speed
    if(left) player.angle -= player.turnRate*1.2;
    if(right) player.angle += player.turnRate*1.2;
    if(up) player.speed = 2.2; else player.speed = 1.6;
  }

  function spawnBots(n){
    bots = [];
    for(let i=0;i<n;i++){
      const b = new Snake({isBot:true, length: 10 + Math.floor(rand(8,40)), speed:1.2 + rand(0,0.4), turnRate: 0.08 + rand(0,0.06)});
      bots.push(b); entities.push(b);
    }
  }

  function startGame(){
    // reset
    entities = [];
    foods = [];
    bots = [];
    tick=0;
    spawnFood(80);
    // player
    player = new Snake({isBot:false, color:'#7ec8ff', length:24, speed:1.6, segmentSize:9});
    entities.push(player);
    // bots
    spawnBots(settings.botCount);
    running=true;
    document.getElementById('startBtn').disabled=true;
    document.getElementById('stopBtn').disabled=false;
  }

  function stopGame(){ running=false; document.getElementById('startBtn').disabled=false; document.getElementById('stopBtn').disabled=true; }

  function update(){
    tick++;
    if(!running) return;
    // bots
    updateBots();
    handlePlayerInput();
    for(const s of entities) s.update();
    // occasionally spawn food
    if(foods.length < 60 && Math.random() < 0.3) spawnFood(1);
  }

  function draw(){
    // clear with gradient
    const g = ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,'#07101a'); g.addColorStop(1,'#0f1720'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    // draw foods
    for(const f of foods){ ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.arc(f.x,f.y,4,0,Math.PI*2); ctx.fill(); }
    // draw snakes sorted by length
    const sorted = entities.slice().filter(s=>s.alive).sort((a,b)=>a.length-b.length);
    for(const s of sorted) s.draw(ctx);

    // HUD
    document.getElementById('score').textContent = 'Score: ' + (player?player.score:0);
    document.getElementById('alive').textContent = 'Alive: ' + entities.filter(s=>s.alive).length;
  }

  function loop(){ update(); draw(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);

  // UI wiring
  document.getElementById('startBtn').addEventListener('click', ()=>{
    settings.botCount = Math.max(0, parseInt(document.getElementById('botCount').value) || 0);
    settings.difficulty = parseInt(document.getElementById('difficulty').value) || 2;
    startGame();
  });
  document.getElementById('stopBtn').addEventListener('click', ()=>{ stopGame(); });

  // initial spawn so the scene isn't empty when not running
  spawnFood(120);
})();
