// #region Config & state
const SCREEN_H = 600, SCREEN_W = 600;
const MAX_LIVES = 3;
let sky;
let highscore = 0;
let score = 0;
let forg = createFrog();
let startTime = 0;
let spawnTime = 0;
let clockStarted = false;
let lives = MAX_LIVES;
let dead = false;
let drewDeathScreen = false;

const PLATFORM_SPACING = 300;
const SPACE_PLATFORM_SPACING = 390;
let highestPlatform = 3*PLATFORM_SPACING;

const FROG_GRAVITY = -0.5;
const SPACE_FROG_GRAVITY = -0.35;

function getPlatformSpacing() {
    return lerp(PLATFORM_SPACING, SPACE_PLATFORM_SPACING, spaceAmount);
}

function getFrogGravity() {
    return lerp(FROG_GRAVITY, SPACE_FROG_GRAVITY, spaceAmount);
}

let camY = 0;
const CAM_TARGET = SCREEN_H/6;
const CAM_EASE = 0.01;

const ROUNDING = 4;

const SPAWN_TIME = 5000; // ms
const SHARK_LAUNCH_FORCE = 10;
const HOLD_DELTA_CAP = 500;

const debugGraphics = {};

const clouds = [];
const birds = [];
const stars = [];
const trees = [];
const mountains = [];
const grassTufts = [];

const PLATFORM_HEIGHT = 70;
const platforms = [];

const powerups = [];
const barriers = [];
const particleSystem = createParticleSystem();

const shark = createShark();
const alien = createAlien();

const SPACE_HEIGHT = 200; // score where space starts
const SPACE_FADE = 0.012;
let spaceAmount = 0;
let wasInSpace = false;
let nextAlienTime = 0;
const ALIEN_SPAWN_TIME = 6000;

// Power-ups
const BARRIER_DROP = 130;
const JETPACK_THRUST = 0.9;
const JETPACK_MAX_SPEED = 9;
const POWERUP_OFFSET = 75;
const POWERUP_CHANCE = 0.33; // per platform
const POWERUP_INFO = {
    life:       { color: [255, 120, 170], icon: '❤️', duration:  null, weight: [0, 0.1, 0.2]   }, // spawn chance based on lives
    barrier:    { color: [ 80, 180, 255], icon: '🛡️', duration:  null, weight: 1   },             // no duration; can be landed on once
    invincible: { color: [255, 210,  70], icon: '⭐', duration: 10000, weight: 1   },
    jump:       { color: [120, 230, 120], icon: '⬆️', duration: 15000, weight: 1   },
    trajectory: { color: [185, 145, 255], icon: '🎯', duration: 20000, weight: 1   },
    jetpack:    { color: [255, 140,  60], icon: '🚀', duration:  5000, weight: 0.5 },
};

const POWERUP_COMPAT_MATRIX = {
    _order:     [ 'jetpack', 'trajectory', 'jump',      'invincible', 'barrier',   'life' ],
    life:       [ true,      true,         true,        true,         true,         true, ],
    barrier:    [ true,      true,         true,        true,         true,               ],
    invincible: [ true,      true,         true,        true,                             ],
    jump:       [ false,     true,         true,                                          ],
    trajectory: [ false,     true,                                                        ],
    jetpack:    [ true,                                                                   ],
};

let invincibleUntil = 0;
let jumpBoostUntil = 0;
let jetpackUntil = 0;
let jumpVisUntil = 0;

let startedHold = null;
let nextBirdTime = 0;
// #endregion

// #region World gen
function createCloud() {
    return {
        x: random(-width, width),
        y: random(30, height*0.55),
        size: random(35, 80),
        speed: random(0.15, 0.5),
        layer: random(0.2, 1),
        phase: random(TWO_PI)
    };
}

function createStars() {
    for (let i = 0; i < 110; i++) {
        stars.push({
            x: random(width),
            y: random(height),
            size: random(0.8, 2.6),
            phase: random(TWO_PI),
            speed: random(0.4, 1.4)
        });
    }
}

function createScenery() {
    for (let i = 0; i < 6; i++) {
        mountains.push({
            x: random(-100, width+100),
            w: random(220, 460),
            h: random(180, 330),
            shade: random(-18, 18)
        });
    }
    for (let i = 0; i < 16; i++) {
        trees.push({
            x: random(0, width),
            h: random(55, 120),
            w: random(28, 62),
            shade: random(-12, 12)
        });
    }
    for (let i = 0; i < 80; i++) {
        grassTufts.push({
            x: random(0, width),
            h: random(5, 15)
        });
    }
}

function createPlatform(y) {
    let randW = random(100, 400);
    let randX = random(randW/2, width-randW/2);

    return {
        posX: randX, posY: y,
        w: randW,

        display() {
            rectMode(CENTER);
            noStroke();
            fill(
                // tint lightens as we enter space
                lerp(50, 205, spaceAmount),
                lerp(100, 230, spaceAmount),
                lerp(50, 255, spaceAmount),
                50
            );
            rect(this.posX, height - this.posY, this.w, PLATFORM_HEIGHT, ROUNDING);
        }
    };
}

// #endregion

// #region Entities
function createShark() {
    return {
        posX: 0, posY: 0,
        velX: 0, velY: 0,
        drag: 0.99,
        grav: -0.2,
        facingLeft: false,

        w: 40, h: 40,
        img: null,
        active: false,

        update () {
            if (!this.active) return;

            this.velY += this.grav;

            this.velX *= this.drag;
            this.velX *= this.drag;

            this.posX += this.velX;
            this.posY += this.velY;

            const halfW = (this.w*1.4 + forg.w)/2;
            const halfH = (this.h + forg.h)/2;
            if (
                abs(this.posX - forg.posX) < halfW &&
                abs(this.posY - forg.posY) < halfH
            ) {
                handleEnemyHit(this);
            }
        },

        display() {
            if (!this.active) return;

            rectMode(CENTER);
            stroke(0, 50, 0);
            fill(50, 110, 200);
            rect(this.posX, height - this.posY - this.h/2, this.w*1.4, this.h, ROUNDING);
            const dir = this.facingLeft ? -1 : 1;

            triangle(
                this.posX,
                height - this.posY - this.h,
                this.posX - dir*this.w/3,
                height - this.posY - this.h,
                this.posX - dir*1.2*this.w/3,
                height - this.posY - 1.4*this.h,
            );

            fill(255, 150, 150);
            const eyeW = this.w/5;
            const eyeH = 3*this.h/5;
            const eyeSpacing = 3*this.w/10;
            triangle(
                this.posX,
                height - this.posY - eyeH,
                this.posX + dir*eyeW,
                height - this.posY + eyeW - eyeH,
                this.posX,
                height - this.posY + eyeW - eyeH,
            );
            triangle(
                this.posX + dir*(eyeW + eyeSpacing),
                height - this.posY - eyeH,
                this.posX + dir*eyeSpacing,
                height - this.posY + eyeW - eyeH,
                this.posX + dir*(eyeW + eyeSpacing),
                height - this.posY + eyeW - eyeH,
            );
        },

        spawn(){
            const spawnLeft = random(0, 1) < 0.5;

            this.active = true;
            this.posX = spawnLeft ? 0 : width;
            this.posY = camY;

            this.velX = (spawnLeft ? 1 : -1) * SHARK_LAUNCH_FORCE;
            this.velY = SHARK_LAUNCH_FORCE*4;

            this.facingLeft = !spawnLeft;

            this.posY < height/2 + camY? this.velY = SHARK_LAUNCH_FORCE : this.velY = -SHARK_LAUNCH_FORCE;
        }
    }
}

function createAlien() {
    return {
        active: false,
        posX: 0, posY: 0,
        baseY: 0,
        phase: 0,
        amplitude: 60,
        speed: 3,
        dir: 1,
        w: 58, h: 42,

        spawn() {
            this.active = true;
            this.dir = random() < 0.5 ? 1 : -1;
            this.posX = this.dir > 0 ? -this.w : width + this.w;

            // Screen position -> world position
            const screenY = random(220, 420);
            this.baseY = height + camY - screenY;
            this.posY = this.baseY;

            this.phase = random(TWO_PI);
            this.amplitude = random(45, 85);
            this.speed = random(2.2, 3.4);
        },

        update() {
            if (!this.active) return;

            this.phase += 0.045;
            this.posX += this.dir * this.speed;
            this.posY = this.baseY + sin(this.phase) * this.amplitude;

            if (this.posX < -this.w*2 || this.posX > width + this.w*2) {
                this.active = false;
                return;
            }

            const halfW = (this.w + forg.w)/2;
            const halfH = (this.h + forg.h)/2;
            if (
                abs(this.posX - forg.posX) < halfW &&
                abs(this.posY - forg.posY) < halfH
            ) {
                handleEnemyHit(this);
            }
        },

        display() {
            if (!this.active) return;

            const cx = this.posX;
            const cy = height - this.posY - this.h/2;
            const back = -this.dir;

            noStroke();

            // Exhaust flame
            const flame = 8 + sin(millis()*0.03) * 4;
            fill(255, 170, 50, 190);
            triangle(
                cx + back*this.w*0.25, cy + this.h*0.08,
                cx + back*this.w*0.25, cy - this.h*0.08,
                cx + back*(this.w*0.25 + flame), cy
            );

            // Saucer body
            fill(135, 145, 180);
            ellipse(cx, cy, this.w, this.h*0.48);
            fill(175, 185, 215);
            ellipse(cx, cy - this.h*0.06, this.w*0.72, this.h*0.28);

            // Dome and alien
            fill(90, 220, 255, 170);
            ellipse(cx, cy - this.h*0.28, this.w*0.42, this.h*0.55);
            fill(110, 255, 140);
            ellipse(cx, cy - this.h*0.28, this.w*0.18, this.h*0.3);
            fill(20);
            circle(cx - 4, cy - this.h*0.31, 3);
            circle(cx + 4, cy - this.h*0.31, 3);

            // Running lights
            fill(255, 90, 90);
            circle(cx - this.w*0.3, cy + this.h*0.08, 5);
            fill(255, 230, 80);
            circle(cx, cy + this.h*0.12, 5);
            fill(90, 255, 140);
            circle(cx + this.w*0.3, cy + this.h*0.08, 5);
        }
    }
}

function createFrog() {
    return {
        posX: 0, posY: 0,
        velX: 0, velY: 0,
        drag: 0.999,
        xJumpForce: 1,
        yJumpForce: 4,
        facingLeft: false,

        w: 40, h: 40,
        img: null,

        jump(multiplier = 1) {
            const boost = isJumpBoostActive() ? Math.SQRT2 : 1;
            this.velY += this.yJumpForce * multiplier * boost;
            this.velX += this.xJumpForce * (this.facingLeft ? -1 : 1) * multiplier;
        },

        update () {
            const prevY = this.posY;

            this.velY += getFrogGravity();

            this.velX *= this.drag;
            this.velX *= this.drag;

            this.posX += this.velX;
            this.posY += this.velY;

            // Ground collision
            if (this.posY < 0) {
                this.posY = 0;
                this.velY = 0;
                this.velX = 0;
            }
            // Wall collision
            if (this.posX < this.w/2) {
                this.posX = this.w/2;
                this.velX *= -1;
            }
            if (this.posX > width-this.w/2) {
                this.posX = width-this.w/2;
                this.velX *= -1;
            }

            // Platform collision
            for (let plat of platforms) {
                const platSurface = plat.posY + PLATFORM_HEIGHT/2;
                const forgL = this.posX - this.w/2;
                const forgR = this.posX + this.w/2;

                const overPlatform = forgR > plat.posX - plat.w/2 && forgL < plat.posX + plat.w/2;

                // Land only when crossing surface from above
                // Also catches fast falls that skip the surface
                const crossedSurface = prevY >= platSurface && this.posY <= platSurface;

                if (this.velY <= 0 && overPlatform && crossedSurface) {
                    this.posY = platSurface;
                    this.velY = 0;
                    this.velX *= 0.1;
                }
            }

            // Barrier power-up collision
            for (let i = barriers.length-1; i >= 0; i--) {
                const barrier = barriers[i];
                const surface = barrier.posY + barrier.h/2;
                const overlapped = this.posX + this.w/2 > barrier.posX - barrier.w/2 &&
                    this.posX - this.w/2 < barrier.posX + barrier.w/2;
                const crossed = prevY >= surface && this.posY <= surface;

                if (this.velY <= 0 && overlapped && crossed) {
                    this.posY = surface;
                    this.velY = 0;
                    this.velX *= 0.1;
                    barrier.used = true;
                }

                if (barrier.used) {
                    const resting = abs(this.posY - surface) < 0.6 && overlapped;
                    if (!resting) barriers.splice(i, 1);
                }
            }
        },

        display() {
            rectMode(CENTER);
            stroke(0, 50, 0);

            // Body
            fill(100, 255, 100);
            rect(this.posX, height - this.posY - this.h/2, this.w, this.h, ROUNDING);

            // Eyes
            fill(255);
            rect(this.posX + this.w*(this.facingLeft ? -1 : 1)/10, height - this.posY - this.h/2, this.w/5, this.h/5);
            rect(this.posX + 2*this.w*(this.facingLeft ? -1 : 1)/5, height - this.posY - this.h/2, this.w/5, this.h/5);
        }
    }
}

// #endregion

// #region Setup
function setup () {
    randomSeed(Date.now());

    createCanvas(SCREEN_W, SCREEN_H).parent('game-canvas');
    camY = -CAM_TARGET;

    platforms.push(createPlatform(PLATFORM_SPACING));
    platforms.push(createPlatform(2*PLATFORM_SPACING));
    platforms.push(createPlatform(3*PLATFORM_SPACING));

    forg.posX = width / 2; // ground level
    forg.posY = 0;

    for (let c = 0; c < 6; c++) {
        clouds.push(createCloud());
    }

    createStars();
    createScenery();
}

// #endregion

// #region Input
function isKey(event, letter) {
    const eventCode = event && typeof event.code === 'string' ? event.code : '';
    const systemCode = typeof code === 'string' ? code : '';
    if (eventCode === `Key${letter.toUpperCase()}` || systemCode === `Key${letter.toUpperCase()}`) {
        return true;
    }

    const eventKey = event && typeof event.key === 'string' ? event.key : '';
    const systemKey = typeof key === 'string' ? key : '';
    return eventKey.toLowerCase() === letter.toLowerCase() ||
        systemKey.toLowerCase() === letter.toLowerCase();
}

const KEY_CODES = { a: 65, d: 68, w: 87 };

function isKeyHeld(letter) {
    return keyIsDown(`Key${letter.toUpperCase()}`) ||
        keyIsDown(letter) ||
        keyIsDown(KEY_CODES[letter]);
}

function keyPressed(event) {
    if (dead && isKey(event, 'r')) {
        window.location.reload();
        return;
    }
    if (isKey(event, 'w') && startedHold === null && !isJetpackActive()) {
        startedHold = millis();
    }
    if (isKey(event, 'a')) {
        forg.facingLeft = true;
    }
    if (isKey(event, 'd')) {
        forg.facingLeft = false;
    }
}

function getHoldDelta() {
    if (startedHold === null) return 0;
    return min(millis() - startedHold, HOLD_DELTA_CAP);
}

function keyReleased(event) {
    if (isKey(event, 'w') && startedHold !== null) {
        const strength = getHoldDelta() / HOLD_DELTA_CAP;
        forg.jump(strength * HOLD_DELTA_CAP * 0.01);
        spawnJumpParticles(strength);
        startedHold = null;
    }
}

// #endregion

// #region Power-ups
const isInvincibleActive = () =>      millis() < invincibleUntil;
const isJumpBoostActive  = () =>      millis() < jumpBoostUntil;
const isJetpackActive    = () =>      millis() < jetpackUntil;
const isJumpVisActive    = () =>      millis() < jumpVisUntil;
const secondsLeft        = (until) => max(0, ceil((until - millis()) / 1000));

function pickPowerupType() {
    const entries = Object.entries(POWERUP_INFO)
        .filter(([, info]) => typeof info.weight === 'number' && info.weight > 0);
    const totalWeight = entries.reduce((total, [, info]) => total + info.weight, 0);

    let roll = random(totalWeight);
    for (const [type, info] of entries) {
        roll -= info.weight;
        if (roll <= 0) return type;
    }

    return entries[entries.length-1][0];
}

function getLifePowerupChance() {
    // weight[0] -> full health; [1] -> 2 lives; [2] -> last life
    const chances = POWERUP_INFO.life.weight;
    const livesLost = MAX_LIVES - lives;
    const index = Math.min(chances.length - 1, Math.max(0, livesLost));
    return chances[index];
}

function addPowerup(platform, forcedType = null) {
    const type = forcedType || pickPowerupType();
    const posX = constrain(
        platform.posX + random(-platform.w/3, platform.w/3),
        30, width-30
    );

    powerups.push({
        type,
        posX,
        posY: platform.posY + PLATFORM_HEIGHT/2 + POWERUP_OFFSET,
        w: 34, h: 34,
        phase: random(TWO_PI),
        platformY: platform.posY, platformW: platform.w
    });
}

function maybeAddPowerup(platform) {
    // roll extra life first
    if (random() < getLifePowerupChance()) {
        addPowerup(platform, 'life');
        return;
    }

    if (random() < POWERUP_CHANCE) addPowerup(platform);
}

function getActiveTimedPowerups() {
    const active = [];
    if (isInvincibleActive()) active.push('invincible');
    if (isJumpBoostActive()) active.push('jump');
    if (isJetpackActive()) active.push('jetpack');
    if (isJumpVisActive()) active.push('trajectory');
    return active;
}

function canPowerupsCoexist(typeA, typeB) {
    const order = POWERUP_COMPAT_MATRIX._order;
    const indexA = order.indexOf(typeA);
    const indexB = order.indexOf(typeB);
    if (indexA < 0 || indexB < 0) return false;

    const row = order[Math.max(indexA, indexB)];
    const col = Math.min(indexA, indexB);
    return POWERUP_COMPAT_MATRIX[row][col] === true;
}

function canActivatePowerup(type) {
    return getActiveTimedPowerups().every(activeType =>
        canPowerupsCoexist(type, activeType)
    );
}

function collectPowerup(powerup) {
    const now = millis();

    if (powerup.type === 'life') {
        lives = min(MAX_LIVES, lives + 1);
        spawnLifePickup();
        return true;
    }

    if (powerup.type === 'barrier') {
        const surface = powerup.platformY + PLATFORM_HEIGHT/2;
        barriers.push({
            posX: width/2, posY: surface - BARRIER_DROP,
            w: width, h: 14, used: false
        });
        return true;
    }

    if (!canActivatePowerup(powerup.type)) return false;

    const duration = POWERUP_INFO[powerup.type].duration;

    if (powerup.type === 'invincible') {
        invincibleUntil = now + duration;
    } else if (powerup.type === 'jump') {
        jumpBoostUntil = now + duration;
    } else if (powerup.type === 'jetpack') {
        jetpackUntil = now + duration;
        startedHold = null;
    } else if (powerup.type === 'trajectory') {
        jumpVisUntil = now + duration;
    }

    return true;
}

function updatePowerups() {
    const frogCenterY = forg.posY + forg.h/2;

    for (let i = powerups.length-1; i >= 0; i--) {
        const powerup = powerups[i];
        const dx = abs(powerup.posX - forg.posX);
        const dy = abs(powerup.posY - frogCenterY);

        if (dx < (powerup.w + forg.w)/2 && dy < (powerup.h + forg.h)/2) {
            // Leave incompatible pickups until they can activate
            if (collectPowerup(powerup)) powerups.splice(i, 1);
        }
    }
}

// #endregion

// #region Enemy collisions & jetpack
function handleEnemyHit(enemy) {
    enemy.active = false;

    if (isInvincibleActive()) {
        spawnEnemyDeath(enemy);
    } else {
        spawnBiteEffect();
        lives--;
        if (lives <= 0) {
            lives = 0;
            dead = true;
        }
    }
}

function applyJetpack() {
    if (!isJetpackActive()) return;

    if (isKeyHeld('a')) {
        forg.velX -= 0.3;
        forg.facingLeft = true;
    }
    if (isKeyHeld('d')) {
        forg.velX += 0.3;
        forg.facingLeft = false;
    }
    if (isKeyHeld('w')) {
        forg.velY += JETPACK_THRUST;
        forg.velY = min(forg.velY, JETPACK_MAX_SPEED);
        spawnJetpackFlames();
    }
}

// #endregion

// #region Particle system
function createParticleSystem() {
    const list = [];
    const MAX_PARTICLES = 500;

    return {
        spawn(options = {}) {
            const config = {
                x: 0, y: 0,
                count: 10,
                angleMin: 0,
                angleMax: TWO_PI,
                speedMin: 1,
                speedMax: 4,
                vx: 0, vy: 0,
                spreadX: 0, spreadY: 0,
                lifeMin: 20, lifeMax: 40,
                sizeMin: 3, sizeMax: 8,
                gravity: 0.02,
                drag: 1,
                colors: [[255, 255, 255]],
                shape: 'circle',
                ...options
            };

            for (let i = 0; i < config.count; i++) {
                const angle = random(config.angleMin, config.angleMax);
                const speed = random(config.speedMin, config.speedMax);
                const life = floor(random(config.lifeMin, config.lifeMax + 1));
                const color = config.colors[floor(random(config.colors.length))];

                list.push({
                    x: config.x + random(-config.spreadX, config.spreadX),
                    y: config.y + random(-config.spreadY, config.spreadY),
                    vx: config.vx + cos(angle)*speed,
                    vy: config.vy + sin(angle)*speed,
                    life,
                    maxLife: life,
                    size: random(config.sizeMin, config.sizeMax),
                    gravity: config.gravity,
                    drag: config.drag,
                    color,
                    shape: config.shape
                });
            }

            if (list.length > MAX_PARTICLES) {
                list.splice(0, list.length - MAX_PARTICLES);
            }
        },

        update() {
            for (let i = list.length-1; i >= 0; i--) {
                const p = list[i];
                p.vx *= p.drag;
                p.vy *= p.drag;
                p.vy += p.gravity;
                p.x += p.vx;
                p.y += p.vy;
                p.life--;
                if (p.life <= 0) list.splice(i, 1);
            }
        },

        display() {
            noStroke();
            rectMode(CENTER);

            for (const p of list) {
                const amount = p.life / p.maxLife;
                const size = max(1, p.size*amount);
                fill(p.color[0], p.color[1], p.color[2], 255*amount);

                if (p.shape === 'square') {
                    rect(p.x, height - p.y, size, size, 1);
                } else {
                    circle(p.x, height - p.y, size);
                }
            }
        },

        clear() {
            list.length = 0;
        }
    };
}

function spawnJetpackFlames() {
    particleSystem.spawn({
        x: forg.posX,
        y: forg.posY - 3,
        count: 2,
        angleMin: -PI/2 - 0.6,
        angleMax: -PI/2 + 0.6,
        speedMin: 1.2,
        speedMax: 3.2,
        vx: -forg.velX*0.12,
        spreadX: 7,
        spreadY: 3,
        lifeMin: 10,
        lifeMax: 22,
        sizeMin: 4,
        sizeMax: 9,
        gravity: 0.02,
        colors: [[255, 215, 75], [255, 155, 55], [255, 95, 40]]
    });
}

function spawnJumpParticles(strength = 1) {
    particleSystem.spawn({
        x: forg.posX, y: forg.posY,
        count: 6 + floor(strength*8),
        angleMin: 0, angleMax: TWO_PI,
        speedMin: 0.6, speedMax: 2.2 + strength*1.2,
        spreadX: 9, spreadY: 3,
        lifeMin: 10, lifeMax: 22,
        sizeMin: 3, sizeMax: 7,
        gravity: -0.02, drag: 0.985,
        colors: [[225, 255, 210], [175, 235, 155], [255, 255, 255]]
    });
}

function spawnBiteEffect() {
    const x = forg.posX;
    const y = forg.posY + forg.h/2;

    // Red impact burst
    particleSystem.spawn({
        x, y, count: 18,
        speedMin: 2, speedMax: 6, lifeMin: 18,
        lifeMax: 36,
        sizeMin: 3, sizeMax: 9,
        gravity: -0.05, drag: 0.97,
        colors: [[255, 70, 60], [255, 160, 60], [255, 240, 210]]
    });

    // Chunky square sparks
    particleSystem.spawn({
        x, y, count: 8,
        speedMin: 1, speedMax: 3,
        lifeMin: 14, lifeMax: 28,
        sizeMin: 3, sizeMax: 6,
        gravity: -0.08, drag: 0.95,
        colors: [[255, 90, 70], [255, 200, 90]],
        shape: 'square'
    });
}

function spawnEnemyDeath(enemy) {
    particleSystem.spawn({
        x: enemy.posX,
        y: enemy.posY + enemy.h/2,
        count: 22,
        speedMin: 1.5, speedMax: 5,
        lifeMin: 18, lifeMax: 38,
        sizeMin: 3, sizeMax: 9,
        gravity: 0.01, drag: 0.98,
        colors: [[255, 225, 100], [255, 255, 220], [120, 230, 255]]
    });
}

function spawnLifePickup() {
    particleSystem.spawn({
        x: forg.posX,
        y: forg.posY + forg.h/2,
        count: 22,
        speedMin: 1, speedMax: 3.5,
        lifeMin: 20, lifeMax: 40,
        sizeMin: 3, sizeMax: 8,
        gravity: 0.01, drag: 0.98,
        colors: [[255, 120, 170], [255, 210, 225], [140, 255, 170]]
    });
}

// #endregion

// #region Jump trajectory
function predictJumpTrajectory(multiplier) {
    let x = forg.posX;
    let y = forg.posY;
    let vx = forg.velX + forg.xJumpForce * (forg.facingLeft ? -1 : 1) * multiplier;
    let vy = forg.velY + forg.yJumpForce * multiplier;

    const points = [{x, y}];

    for (let step = 0; step < 160; step++) {
        const prevY = y;

        vy += getFrogGravity();
        vx *= forg.drag;
        vx *= forg.drag;
        x += vx;
        y += vy;

        if (x < forg.w/2) {
            x = forg.w/2;
            vx *= -1;
        }
        if (x > width - forg.w/2) {
            x = width - forg.w/2;
            vx *= -1;
        }

        if (y <= 0) {
            y = 0;
            points.push({x, y});
            break;
        }

        let landed = false;

        for (const plat of platforms) {
            const surface = plat.posY + PLATFORM_HEIGHT/2;
            const overPlatform = x + forg.w/2 > plat.posX - plat.w/2 &&
                x - forg.w/2 < plat.posX + plat.w/2;

            if (vy <= 0 && overPlatform && prevY >= surface && y <= surface) {
                y = surface;
                landed = true;
                break;
            }
        }

        if (!landed) {
            for (const barrier of barriers) {
                const surface = barrier.posY + barrier.h/2;
                if (vy <= 0 && prevY >= surface && y <= surface) {
                    y = surface;
                    landed = true;
                    break;
                }
            }
        }

        points.push({x, y});
        if (landed) break;
    }

    return points;
}

function drawDashedPath(points) {
    for (let i = 0; i < points.length - 1; i++) {
        // Draw every other segment for dashes
        if (i % 2 === 0) {
            line(
                points[i].x, height - points[i].y,
                points[i+1].x, height - points[i+1].y
            );
        }
    }
}

function drawJumpTrajectory() {
    if (!isJumpVisActive()) return;

    const strength = startedHold !== null ? getHoldDelta()/HOLD_DELTA_CAP : 1;
    const multiplier = strength * HOLD_DELTA_CAP * 0.01;
    const points = predictJumpTrajectory(multiplier);
    if (points.length < 2) return;

    noFill();

    // Dark underlay keeps dashes readable on bright sky
    stroke(10, 15, 30, 90);
    strokeWeight(4);
    drawDashedPath(points);

    stroke(255, 255, 255, 225);
    strokeWeight(2);
    drawDashedPath(points);

    const landing = points[points.length - 1];
    noFill();
    stroke(255, 255, 255, 230);
    strokeWeight(2);
    circle(landing.x, height - landing.y, 12);
}

// #endregion

// #region World updates
function updateClouds() {
    for (const cloud of clouds) {
        cloud.x += cloud.speed * (0.5 + cloud.layer);
        if (cloud.x > width + cloud.size) {
            cloud.x = -cloud.size;
            cloud.y = random(30, height*0.55);
        }
    }
}

function updateBirds(inSpace) {
    if (!inSpace && spaceAmount < 0.5 && millis() > nextBirdTime) {
        const dir = random() < 0.5 ? 1 : -1;
        const count = floor(random(1, 4));
        const baseY = random(70, 300);

        for (let i = 0; i < count; i++) {
            birds.push({
                x: dir > 0 ? -30 - i*22 : width+30 + i*22,
                y: baseY + random(-20, 20),
                dir,
                speed: random(1.2, 2.4),
                size: random(5, 11),
                phase: random(TWO_PI)
            });
        }
        nextBirdTime = millis() + random(6000, 13000);
    }

    for (let i = birds.length-1; i >= 0; i--) {
        const bird = birds[i];
        bird.x += bird.dir * bird.speed;
        if (bird.x < -60 || bird.x > width+60) birds.splice(i, 1);
    }
}

function updateSpace() {
    const inSpace = score >= SPACE_HEIGHT;
    const target = inSpace ? 1 : 0;
    spaceAmount += (target - spaceAmount) * SPACE_FADE;

    if (inSpace && !wasInSpace) {
        shark.active = false;
        alien.active = false;
        nextAlienTime = millis() + 1200;
    }
    if (!inSpace && wasInSpace) {
        alien.active = false;
        spawnTime = millis();
    }

    wasInSpace = inSpace;
    return inSpace;
}

function updateEnemies(inSpace) {
    if (inSpace) {
        if (!alien.active && millis() > nextAlienTime) {
            alien.spawn();
            nextAlienTime = millis() + ALIEN_SPAWN_TIME;
        }
        alien.update();
    } else {
        if (millis() - spawnTime > SPAWN_TIME) {
            shark.spawn();
            spawnTime = millis();
        }
        shark.update();
    }
}

// #endregion

// #region Rendering
function setGlobalAlpha(value) {
    if (typeof drawingContext !== 'undefined' && drawingContext) {
        drawingContext.globalAlpha = value;
    }
}

function drawStars() {
    if (spaceAmount <= 0.01) return;

    noStroke();
    for (const star of stars) {
        const twinkle = 0.55 + 0.45*sin(frameCount*0.03*star.speed + star.phase);
        fill(255, 255, 255, 255*spaceAmount*twinkle);
        circle(star.x, star.y, star.size);
    }
}

function drawClouds() {
    if (spaceAmount >= 0.99) return;

    setGlobalAlpha(1 - spaceAmount);
    textAlign(CENTER, CENTER);
    fill(255, 235);

    const span = height*0.75;
    for (const cloud of clouds) {
        let y = cloud.y + camY*0.05*cloud.layer;
        y = ((y % span) + span) % span + 10;

        textSize(cloud.size);
        text("☁️", cloud.x, y);
    }
    setGlobalAlpha(1);
}

function drawBirds() {
    if (spaceAmount >= 0.99) return;

    setGlobalAlpha(1 - spaceAmount);
    stroke(35, 35, 55);
    strokeWeight(2);
    noFill();

    for (const bird of birds) {
        const wing = sin(frameCount*0.25 + bird.phase) * bird.size*0.5;
        line(bird.x - bird.size, bird.y + wing, bird.x, bird.y);
        line(bird.x, bird.y, bird.x + bird.size, bird.y + wing);
    }
    setGlobalAlpha(1);
}

function drawSkyAndWeather() {
    const skyColor = lerpColor(color(105, 202, 255), color(6, 8, 22), spaceAmount);
    background(skyColor);

    drawStars();

    if (spaceAmount < 0.995) {
        setGlobalAlpha(1 - spaceAmount);
        textAlign(CENTER, CENTER);
        textSize(80);
        fill(255, 240);
        text("☀️", 4*width/5, height/5);
        setGlobalAlpha(1);
    }

    drawClouds();
    drawBirds();
}

function drawMountains() {
    noStroke();
    for (const m of mountains) {
        fill(76 + m.shade, 116 + m.shade, 96 + m.shade);
        triangle(m.x - m.w/2, height, m.x, height - m.h, m.x + m.w/2, height);

        fill(94 + m.shade, 138 + m.shade, 114 + m.shade);
        triangle(
            m.x - m.w*0.18, height,
            m.x + m.w*0.1, height - m.h*0.68,
            m.x + m.w*0.36, height
        );
    }
}

function drawGround() {
    rectMode(CORNER);
    noStroke();

    fill(76, 112, 56);
    rect(0, height, width, 150);
    fill(92, 158, 68);
    rect(0, height, width, 22);
    fill(125, 210, 95);
    rect(0, height, width, 6);

    stroke(88, 178, 72);
    strokeWeight(2);
    for (const tuft of grassTufts) {
        line(tuft.x, height, tuft.x - 3, height - tuft.h);
        line(tuft.x + 3, height, tuft.x + 4, height - tuft.h*0.7);
    }
    noStroke();
}

function drawTrees() {
    rectMode(CORNER);
    noStroke();

    for (const tree of trees) {
        fill(105, 72, 46);
        rect(tree.x - tree.w*0.07, height - tree.h, tree.w*0.14, tree.h);

        fill(54 + tree.shade, 136 + tree.shade, 66 + tree.shade);
        ellipse(tree.x, height - tree.h - 12, tree.w, tree.w*0.9);
        ellipse(tree.x - tree.w*0.25, height - tree.h + 4, tree.w*0.7, tree.w*0.75);
        ellipse(tree.x + tree.w*0.25, height - tree.h + 4, tree.w*0.7, tree.w*0.75);
    }
}

function drawBarriers() {
    rectMode(CENTER);
    for (const barrier of barriers) {
        stroke(170, 240, 255, 220);
        strokeWeight(2);
        fill(70, 160, 255, 100);
        rect(barrier.posX, height - barrier.posY, barrier.w, barrier.h, ROUNDING);

        stroke(220, 250, 255, 230);
        line(
            barrier.posX - barrier.w/2 + 5,
            height - barrier.posY - barrier.h/2,
            barrier.posX + barrier.w/2 - 5,
            height - barrier.posY - barrier.h/2
        );
    }
    noStroke();
}

function drawPowerups() {
    textAlign(CENTER, CENTER);
    textSize(20);

    for (const powerup of powerups) {
        const info = POWERUP_INFO[powerup.type];
        const bob = sin(millis()*0.004 + powerup.phase) * 4;
        const x = powerup.posX;
        const y = height - powerup.posY - bob;

        noStroke();
        fill(info.color[0], info.color[1], info.color[2], 215);
        circle(x, y, powerup.w);
        fill(255);
        text(info.icon, x, y + 1);
    }
}

function drawLives() {
    textAlign(CENTER, CENTER);
    textSize(24);
    noStroke();

    const spacing = 36;
    for (let i = 0; i < MAX_LIVES; i++) {
        const x = width/2 + (i - (MAX_LIVES-1)/2)*spacing;
        const y = 23;

        fill(255);
        text("🐸", x, y);

        if (i >= lives) {
            stroke(255, 55, 55);
            strokeWeight(3);
            line(x - 10, y - 10, x + 10, y + 10);
            line(x + 10, y - 10, x - 10, y + 10);
            noStroke();
        }
    }
}

function drawPowerupTimers() {
    const timers = [];

    if (isInvincibleActive()) {
        timers.push("⭐ " + secondsLeft(invincibleUntil) + "s");
    }
    if (isJumpBoostActive()) {
        timers.push("⬆️ " + secondsLeft(jumpBoostUntil) + "s");
    }
    if (isJetpackActive()) {
        timers.push("🚀 " + secondsLeft(jetpackUntil) + "s");
    }
    if (isJumpVisActive()) {
        timers.push("🎯 " + secondsLeft(jumpVisUntil) + "s");
    }
    if (barriers.length > 0) {
        timers.push("🛡 " + barriers.length);
    }
    if (timers.length === 0) return;

    textAlign(CENTER, CENTER);
    textSize(12);
    fill(255);
    noStroke();
    text(timers.join("   "), width/2, 52);
}

function drawHud(elapsedTime) {
    fill(255);
    noStroke();
    textAlign(LEFT);
    textSize(20);
    text("Score: " + score.toFixed(2), 20, 30);
    textSize(10);
    text("⭐ Best: " + highscore.toFixed(2), 23, 44);

    textSize(15);
    textAlign(RIGHT);
    text((elapsedTime*0.001).toFixed(2) + "🕑", width-10, 30);

    drawLives();
    drawPowerupTimers();
}

function drawHoldBar() {
    if (startedHold !== null) {
        const holdRatio = getHoldDelta() / HOLD_DELTA_CAP;
        rectMode(CENTER);
        fill(230, 50, 50);
        stroke(0);
        strokeWeight(2);
        // Fill to full width over HOLD_DELTA_CAP ms, then stay full
        rect(width/2, height - 10, max(20, width * holdRatio), 4);
    }
}

// #endregion

// #region Main game loop
function drawDeathScreen() {
    if (drewDeathScreen) return;
    drewDeathScreen = true;
    rectMode(CORNER);
    noStroke();
    fill(0, 0, 0, 80);
    rect(0, 0, width, height);

    textSize(50);
    textAlign(CENTER, CENTER);
    fill(100, 50, 50);
    text("FORG IS KIL\n🐸", width/2+2, height/2+2);
    fill(255, 50, 50);
    text("FORG IS KIL\n🐸", width/2, height/2);
    textSize(14);
    fill(255);
    text("Press R to restart", width/2, height/2 + 80);
}

function drawDebugGraphics() {
    for (let key in debugGraphics) {
        if (key !== null) { debugGraphics[key](); }
    }
}

function draw () {
    if (!clockStarted) {
        startTime = millis();
        spawnTime = millis();
        nextBirdTime = millis() + random(2500, 5000);
        clockStarted = true;
    }

    let elapsedTime = millis() - startTime;

    if (dead) {
        drawDeathScreen();
        return;
    }

    // Update
    applyJetpack();
    forg.update();

    calculateScore();
    const inSpace = updateSpace();

    updatePowerups();
    particleSystem.update();
    updateEnemies(inSpace);
    updateClouds();
    updateBirds(inSpace);

    // Camera
    const camDelta = camY - forg.posY + CAM_TARGET;
    camY -= camDelta * CAM_EASE * (camDelta > 0 ? 3 : 1);

    // Platform gaps widen as gravity drops in space
    const platformSpacing = getPlatformSpacing();
    if (forg.posY > highestPlatform - 2*platformSpacing) {
        highestPlatform += platformSpacing;
        const platform = createPlatform(highestPlatform + random(platformSpacing/3));
        platforms.push(platform);
        maybeAddPowerup(platform);
    }

    // Display
    drawSkyAndWeather();

    // Draw world
    push();
    translate(0, camY);

    drawMountains();
    drawGround();
    drawTrees();

    for (let plat of platforms) {
        plat.display();
    }

    drawBarriers();
    drawPowerups();
    drawJumpTrajectory();
    particleSystem.display();

    forg.display();
    shark.display();
    alien.display();

    drawDebugGraphics();

    pop();

    drawHoldBar();
    drawHud(elapsedTime);
}

function calculateScore() {
    // Score from height
    score = forg.posY/100;
    highscore = max(highscore, score);
}
// #endregion
