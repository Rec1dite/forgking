// #region Config & state
const SCREEN_H = 600, SCREEN_W = 600;
const MAX_LIVES = 3;
const MOBILE_PERF = window.matchMedia(
    '(max-width: 720px), (max-height: 600px), (pointer: coarse)'
).matches;
const MOBILE_RENDER_SCALE = 0.85;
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

// Platform reach limits
const PLATFORM_REACH_SAFETY = 0.9;
const PLATFORM_HORIZONTAL_MIN = 105;
const PLATFORM_HORIZONTAL_MAX = 115;

function getPlatformSpacing() {
    return lerp(PLATFORM_SPACING, SPACE_PLATFORM_SPACING, spaceAmount);
}

function getFrogGravity() {
    return lerp(FROG_GRAVITY, SPACE_FROG_GRAVITY, spaceAmount);
}

function getMaxJumpRise() {
    const gravity = getFrogGravity();
    const jumpVelocity = forg.yJumpForce * HOLD_DELTA_CAP * 0.01;
    let velocity = jumpVelocity;
    let rise = 0;

    while (velocity + gravity > 0) {
        velocity += gravity;
        rise += velocity;
    }

    return rise;
}

function getMaxPlatformGap() {
    return getMaxJumpRise() * PLATFORM_REACH_SAFETY;
}

let camY = 0;
const CAM_TARGET = SCREEN_H/6;
const CAM_EASE = 0.01;
const CAM_EASE_BONUS_JUMP = 0.008;
const CAM_EASE_BONUS_JETPACK = 0.012;
const CAM_SNAP_EASE = 0.03;
let camSnap = 0;

const ROUNDING = 4;

const SPAWN_TIME = 5000; // ms
const SHARK_LAUNCH_FORCE = 10;
const HOLD_DELTA_CAP = 500;
const MAX_JUMPS = 2;
const SWIPE_DOWN_THRESHOLD = 32;
const SWIPE_HORIZONTAL_THRESHOLD = 24;
const TAP_MAX_MOVE = 14;
const TAP_MAX_TIME = 300;

const KONAMI_CODE = [
    'up', 'up', 'down', 'down',
    'left', 'right', 'left', 'right',
    'b', 'a', 'start'
];

const debugGraphics = {};

const clouds = [];
const birds = [];
const stars = [];
const planets = [];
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
const ALIEN_KNOCKBACK_FORCE = 26;

const MOON_MIN_SCORE = 300;
const MOON_MAX_SCORE = 500;
const PLANET_MIN_SCORE = 450;
const PLANET_FADE_SCORE = 30;
const PLANET_COUNT = MOBILE_PERF ? 5 : 8;
const PLANET_PATTERNS = ['bands', 'spots', 'caps', 'plain'];
const PLANET_PALETTE = [
    [104, 140, 255],
    [170, 120, 255],
    [255, 110, 160],
    [ 80, 210, 200],
    [245, 165,  85],
    [120, 210, 140],
    [210, 120,  90],
    [130, 180, 240]
];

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

const EMOJI_URLS = {
    life:       'assets/emoji/heart.svg?v=3',
    barrier:    'assets/emoji/shield.svg?v=3',
    invincible: 'assets/emoji/star.svg?v=3',
    jump:       'assets/emoji/up.svg?v=3',
    trajectory: 'assets/emoji/target.svg?v=3',
    jetpack:    'assets/emoji/rocket.svg?v=3',
    sun:        'assets/emoji/sun.svg?v=3',
    cloud:      'assets/emoji/cloud.svg?v=3',
    frog:       'assets/emoji/frog.svg?v=3',
    clock:      'assets/emoji/clock.svg?v=3'
};
const EMOJI_FALLBACKS = {
    sun: '☀️',
    cloud: '☁️',
    frog: '🐸',
    clock: '🕑'
};
const EMOJI_SCALE = 1.3;
const emojiImages = {};

const AUDIO_URLS = {
    earth: 'assets/audio/earth.mp3',
    space: 'assets/audio/space.mp3',
    jump: 'assets/audio/jump.mp3',
    doubleJump: 'assets/audio/double-jump.mp3',
    land: 'assets/audio/land.mp3',
    hurt: 'assets/audio/hurt.mp3',
    enemyDeath: 'assets/audio/enemy-death.mp3',
    gameOver: 'assets/audio/game-over.mp3',
    life: 'assets/audio/life.mp3',
    barrier: 'assets/audio/barrier.mp3',
    invincible: 'assets/audio/invincible.mp3',
    jumpPowerup: 'assets/audio/jump-powerup.mp3',
    jetpack: 'assets/audio/jetpack.mp3',
    trajectory: 'assets/audio/trajectory.mp3',
    jetpackLoop: 'assets/audio/jetpack-loop.wav'
};
const POWERUP_SOUNDS = {
    life: 'life',
    barrier: 'barrier',
    invincible: 'invincible',
    jump: 'jumpPowerup',
    jetpack: 'jetpack',
    trajectory: 'trajectory'
};
const audioBuffers = {};
let audioCtx = null;
let audioReady = false;
let audioUnlocked = false;
let musicStarted = false;
let masterGain = null;
let musicGain = null;
let sfxGain = null;
let earthSource = null;
let spaceSource = null;
let earthGain = null;
let spaceGain = null;
let jetpackLoopSource = null;
let jetpackLoopGain = null;
let jetpackThrusting = false;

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
let holdCancelled = false;
let pointerHeld = false;
let pointerSteer = 0;
let nextBirdTime = 0;
let lastPlanetCamY = 0;

let godMode = false;
let konamiProgress = 0;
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
    const count = MOBILE_PERF ? 50 : 110;
    for (let i = 0; i < count; i++) {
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
    const mountainCount = MOBILE_PERF ? 4 : 6;
    const treeCount = MOBILE_PERF ? 10 : 16;
    const grassCount = MOBILE_PERF ? 40 : 80;

    for (let i = 0; i < mountainCount; i++) {
        mountains.push({
            x: random(-100, width+100),
            w: random(220, 460),
            h: random(180, 330),
            shade: random(-18, 18)
        });
    }
    for (let i = 0; i < treeCount; i++) {
        trees.push({
            x: random(0, width),
            h: random(55, 120),
            w: random(28, 62),
            shade: random(-12, 12)
        });
    }
    for (let i = 0; i < grassCount; i++) {
        grassTufts.push({
            x: random(0, width),
            h: random(5, 15)
        });
    }
}

function createPlanet(y = random(-height, height)) {
    const baseColor = PLANET_PALETTE[floor(random(PLANET_PALETTE.length))];
    const color = baseColor.map(channel => constrain(channel + random(-28, 28), 0, 255));
    const radius = random(14, 46);

    return {
        x: random(radius, width-radius),
        y,
        radius,
        color,
        pattern: PLANET_PATTERNS[floor(random(PLANET_PATTERNS.length))],
        rotation: random(TWO_PI),
        rotationSpeed: random(-0.006, 0.006),
        drift: random(-0.06, 0.06),
        parallax: random(0.03, 0.12),
        hasRing: random() < 0.18,
        ringAngle: random(-0.6, 0.6),
        ringScale: random(1.3, 1.8),
        ringSquash: random(0.2, 0.42)
    };
}

function createPlanets() {
    const bandHeight = height / PLANET_COUNT;
    for (let i = 0; i < PLANET_COUNT; i++) {
        const y = (i + random(0.15, 0.85)) * bandHeight;
        planets.push(createPlanet(y));
    }
}

function createPlatform(y, anchorX = null) {
    const randW = random(100, 400);
    let randX;

    if (anchorX === null) {
        randX = random(randW/2, width-randW/2);
    } else {
        // Keep the next platform inside a reachable horizontal offset
        const minX = randW/2;
        const maxX = width - randW/2;
        const roomLeft = anchorX - minX;
        const roomRight = maxX - anchorX;

        let direction;
        if (roomLeft >= PLATFORM_HORIZONTAL_MIN && roomRight >= PLATFORM_HORIZONTAL_MIN) {
            direction = random() < 0.5 ? -1 : 1;
        } else if (roomLeft >= PLATFORM_HORIZONTAL_MIN) {
            direction = -1;
        } else if (roomRight >= PLATFORM_HORIZONTAL_MIN) {
            direction = 1;
        } else {
            direction = roomLeft > roomRight ? -1 : 1;
        }

        const offset = random(PLATFORM_HORIZONTAL_MIN, PLATFORM_HORIZONTAL_MAX);
        randX = constrain(anchorX + direction * offset, minX, maxX);
    }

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
            strokeWeight(2);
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
                applyAlienKnockback(this);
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
        jumpsUsed: 0,
        grounded: true,

        w: 40, h: 40,
        img: null,

        canJump() {
            return this.jumpsUsed < MAX_JUMPS;
        },

        jump(multiplier = 1) {
            if (!this.canJump()) return false;

            this.jumpsUsed++;
            const boost = isJumpBoostActive() ? Math.SQRT2 : 1;
            this.velY += this.yJumpForce * multiplier * boost;
            this.velX += this.xJumpForce * (this.facingLeft ? -1 : 1) * multiplier;
            return true;
        },

        update () {
            const prevY = this.posY;
            const wasGrounded = this.grounded;
            let landedThisFrame = false;
            this.grounded = false;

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
                this.jumpsUsed = 0;
                this.grounded = true;

                if (!wasGrounded && !landedThisFrame) {
                    playSound('land', 0.32);
                    landedThisFrame = true;
                }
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
                    this.jumpsUsed = 0;
                    this.grounded = true;

                    if (!wasGrounded && !landedThisFrame) {
                        playSound('land', 0.32);
                        landedThisFrame = true;
                    }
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
                    this.jumpsUsed = 0;
                    this.grounded = true;
                    barrier.used = true;

                    if (!wasGrounded && !landedThisFrame) {
                        playSound('land', 0.32);
                        landedThisFrame = true;
                    }
                }

                if (barrier.used) {
                    const resting = abs(this.posY - surface) < 0.6 && overlapped;
                    if (!resting) barriers.splice(i, 1);
                }
            }
        },

        display() {
            const cx = this.posX;
            const cy = height - this.posY - this.h/2;
            const dir = this.facingLeft ? -1 : 1;
            const rainbowHue = (millis()*0.25) % 360;

            rectMode(CENTER);
            noStroke();

            const drawLeg = (x, y, w, h) => {
                if (isInvincibleActive()) {
                    colorMode(HSB, 360, 100, 100);
                    stroke(140, 100, 30);
                    fill(rainbowHue, 85, 60);
                } else {
                    stroke(0, 50, 0);
                    fill(45, 190, 75);
                }

                strokeWeight(2);
                rect(x, y, w, h, ROUNDING * 1.5);

                if (isInvincibleActive()) colorMode(RGB, 255, 255, 255);
            };

            // Invincible white glow
            if (isInvincibleActive()) {
                const grow = 5 + sin(millis()*0.01)*4;
                for (let layer = 2; layer >= 0; layer--) {
                    const size = grow + layer*6;
                    fill(255, 255, 255, 18);
                    rect(cx, cy, this.w + size*2, this.h + size*2, ROUNDING + size);
                }
            }

            // Jump boost teal/blue-green glow
            if (isJumpBoostActive()) {
                const grow = 6 + sin(millis()*0.012)*4;
                const shift = 0.5 + 0.5*sin(millis()*0.004);
                const glowR = lerp(30, 80, shift);
                const glowG = lerp(230, 255, shift);
                const glowB = lerp(255, 170, shift);

                for (let layer = 1; layer >= 0; layer--) {
                    const size = grow + layer*6;
                    fill(glowR, glowG, glowB, 26);
                    rect(cx, cy, this.w + size*2, this.h + size*2, ROUNDING + size);
                }
            }

            // Jump boost back leg
            if (isJumpBoostActive()) {
                drawLeg(
                    cx - dir*this.w*0.05,
                    cy + this.h*0.33,
                    this.w*0.6,
                    this.h*0.5
                );
            }

            // Body
            if (isInvincibleActive()) {
                colorMode(HSB, 360, 100, 100);
                stroke(140, 100, 30);
                fill(rainbowHue, 85, 180);
            } else {
                stroke(0, 50, 0);
                fill(100, 255, 100);
            }
            rect(cx, cy, this.w, this.h, ROUNDING);
            if (isInvincibleActive()) colorMode(RGB, 255, 255, 255);

            // Jetpack booster
            if (isJetpackActive()) {
                stroke(35, 35, 40);
                strokeWeight(2);
                fill(140, 145, 155);
                rect(cx, height - this.posY + 5, 20, 10, 2);
            }

            // Jump boost front leg
            if (isJumpBoostActive()) {
                drawLeg(
                    cx - dir*this.w*0.4,
                    cy + this.h*0.33,
                    this.w*0.6,
                    this.h*0.5
                );
            }

            // Eyes
            fill(255);
            rect(cx + dir*this.w/10, cy, this.w/5, this.h/5);
            rect(cx + dir*2*this.w/5, cy, this.w/5, this.h/5);

            // Trajectory goggles
            if (isJumpVisActive()) {
                const gx = cx + dir*this.w*0.25;

                stroke(30, 35, 45);
                strokeWeight(1.5);
                fill(95, 105, 120);
                rect(gx, cy, this.w*0.72, this.h*0.32, 3);

                stroke(30, 35, 45);
                strokeWeight(1);
                fill(80, 200, 255);
                rect(gx - this.w*0.15, cy, this.w*0.2, this.h*0.2, 2);
                rect(gx + this.w*0.15, cy, this.w*0.2, this.h*0.2, 2);
            }
        }
    }
}

// #endregion

// #region Setup
async function loadEmojiImages() {
    await Promise.all(
        Object.entries(EMOJI_URLS).map(async ([name, url]) => {
            try {
                emojiImages[name] = await loadImage(url);
            } catch (error) {
                emojiImages[name] = null;
            }
        })
    );
}

function setupAudioUnlock() {
    const unlock = () => {
        unlockAudio();

        if (audioCtx && audioCtx.state === 'running') {
            window.removeEventListener('pointerdown', unlock);
            window.removeEventListener('keydown', unlock);
        }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
}

function unlockAudio() {
    if (!audioCtx) return;

    audioUnlocked = true;
    const resume = audioCtx.state === 'suspended'
        ? audioCtx.resume()
        : Promise.resolve();

    resume
        .then(() => {
            if (audioReady) startMusic();
        })
        .catch(() => {});
}

async function loadAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
        audioCtx = new AudioCtx();
    } catch (error) {
        return;
    }

    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.8;
    masterGain.connect(audioCtx.destination);

    musicGain = audioCtx.createGain();
    musicGain.gain.value = 0.38;
    musicGain.connect(masterGain);

    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = 0.78;
    sfxGain.connect(masterGain);

    await Promise.all(
        Object.entries(AUDIO_URLS).map(async ([name, url]) => {
            try {
                const response = await fetch(url);
                const data = await response.arrayBuffer();
                audioBuffers[name] = await audioCtx.decodeAudioData(data);
            } catch (error) {
                audioBuffers[name] = null;
            }
        })
    );

    audioReady = true;
    if (audioUnlocked) startMusic();
}

function startMusic() {
    if (!audioReady || !audioUnlocked || !audioCtx || musicStarted) return;
    musicStarted = true;

    const startAt = audioCtx.currentTime + 0.05;

    if (audioBuffers.earth) {
        earthSource = audioCtx.createBufferSource();
        earthSource.buffer = audioBuffers.earth;
        earthSource.loop = true;
        earthGain = audioCtx.createGain();
        earthGain.gain.value = 1;
        earthSource.connect(earthGain).connect(musicGain);
        earthSource.start(startAt);
    }

    if (audioBuffers.space) {
        spaceSource = audioCtx.createBufferSource();
        spaceSource.buffer = audioBuffers.space;
        spaceSource.loop = true;
        spaceGain = audioCtx.createGain();
        spaceGain.gain.value = 0;
        spaceSource.connect(spaceGain).connect(musicGain);
        spaceSource.start(startAt);
    }

    if (audioBuffers.jetpackLoop) {
        jetpackLoopSource = audioCtx.createBufferSource();
        jetpackLoopSource.buffer = audioBuffers.jetpackLoop;
        jetpackLoopSource.loop = true;
        jetpackLoopGain = audioCtx.createGain();
        jetpackLoopGain.gain.value = 0;
        jetpackLoopSource.connect(jetpackLoopGain).connect(sfxGain);
        jetpackLoopSource.start(startAt);
    }
}

function updateAudio() {
    if (!musicStarted) return;

    const now = audioCtx.currentTime;

    if (earthGain) {
        earthGain.gain.setTargetAtTime(1 - spaceAmount, now, 0.35);
    }
    if (spaceGain) {
        spaceGain.gain.setTargetAtTime(spaceAmount, now, 0.35);
    }
    if (jetpackLoopGain) {
        jetpackLoopGain.gain.setTargetAtTime(
            jetpackThrusting ? 0.2 : 0,
            now,
            0.06
        );
    }
}

function playSound(name, volume = 0.6, rate = 1) {
    if (!audioUnlocked || !audioCtx || !audioBuffers[name]) return;

    const source = audioCtx.createBufferSource();
    source.buffer = audioBuffers[name];
    source.playbackRate.value = rate;

    const gain = audioCtx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(sfxGain);
    source.start();
}

async function setup () {
    randomSeed(Date.now());

    const minViewport = Math.min(window.innerWidth, window.innerHeight);
    const targetSize = Math.min(600, Math.max(240, minViewport - 46));
    const renderSize = targetSize * MOBILE_RENDER_SCALE;
    const density = MOBILE_PERF ? Math.max(0.45, Math.min(1, renderSize / 600)) : 1;

    const canvas = createCanvas(SCREEN_W, SCREEN_H).parent('game-canvas');
    pixelDensity(density);
    if (MOBILE_PERF) noSmooth();
    await Promise.all([loadEmojiImages(), loadAudio()]);
    setupPointerControls(canvas.elt);
    setupKonamiTouchControls();
    setupAudioUnlock();

    camY = -CAM_TARGET;
    lastPlanetCamY = camY;

    const firstPlatform = createPlatform(PLATFORM_SPACING, width/2);
    const secondPlatform = createPlatform(2*PLATFORM_SPACING, firstPlatform.posX);
    const thirdPlatform = createPlatform(3*PLATFORM_SPACING, secondPlatform.posX);
    platforms.push(firstPlatform, secondPlatform, thirdPlatform);

    forg.posX = width / 2; // ground level
    forg.posY = 0;

    const cloudCount = MOBILE_PERF ? 4 : 6;
    for (let c = 0; c < cloudCount; c++) {
        clouds.push(createCloud());
    }

    createStars();
    createPlanets();
    createScenery();
}

// #endregion

// #region Input
function isKey(event, letter) {
    const eventCode = event && typeof event.code === 'string' ? event.code : '';
    const systemCode = typeof code === 'string' ? code : '';
    if (eventCode === letter || systemCode === letter) {
        return true;
    }
    if (eventCode === `Key${letter.toUpperCase()}` || systemCode === `Key${letter.toUpperCase()}`) {
        return true;
    }

    const eventKey = event && typeof event.key === 'string' ? event.key : '';
    const systemKey = typeof key === 'string' ? key : '';
    return eventKey.toLowerCase() === letter.toLowerCase() ||
        systemKey.toLowerCase() === letter.toLowerCase();
}

const KEY_CODES = {
    a: 65, d: 68, w: 87, s: 83,
    ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40
};

function isKeyHeld(letter) {
    return keyIsDown(`Key${letter.toUpperCase()}`) ||
        keyIsDown(letter) ||
        keyIsDown(KEY_CODES[letter]);
}

function startJumpCharge() {
    if (startedHold === null && !holdCancelled && !isJetpackActive() && forg.canJump()) {
        startedHold = millis();
    }
}

function cancelJumpCharge() {
    if (startedHold !== null) {
        startedHold = null;
        holdCancelled = true;
    }
}

function releaseJumpCharge() {
    if (holdCancelled) {
        holdCancelled = false;
        startedHold = null;
        return;
    }

    if (startedHold !== null) {
        const strength = getHoldDelta() / HOLD_DELTA_CAP;
        const isDoubleJump = forg.jumpsUsed > 0;

        if (forg.jump(strength * HOLD_DELTA_CAP * 0.01)) {
            playSound(isDoubleJump ? 'doubleJump' : 'jump', 0.55);
            spawnJumpParticles(strength);
        }
        startedHold = null;
    }
}

function abortJumpCharge() {
    startedHold = null;
    holdCancelled = false;
}

function pushKonamiInput(input) {
    if (input === KONAMI_CODE[konamiProgress]) {
        konamiProgress++;
        if (konamiProgress === KONAMI_CODE.length) {
            godMode = true;
            konamiProgress = 0;
        }
    } else {
        konamiProgress = input === KONAMI_CODE[0] ? 1 : 0;
    }
}

function recordKonamiKey(event) {
    if (event && event.repeat) return;

    if (isKey(event, 'ArrowUp')) {
        pushKonamiInput('up');
    } else if (isKey(event, 'ArrowDown')) {
        pushKonamiInput('down');
    } else if (isKey(event, 'ArrowLeft')) {
        pushKonamiInput('left');
    } else if (isKey(event, 'ArrowRight')) {
        pushKonamiInput('right');
    } else if (isKey(event, 'b')) {
        pushKonamiInput('b');
    } else if (isKey(event, 'a')) {
        pushKonamiInput('a');
    } else if (isKey(event, 'Enter')) {
        pushKonamiInput('start');
    }
}

function setupPointerControls(canvas) {
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let cancelled = false;

    canvas.addEventListener('pointerdown', event => {
        if (!event.isPrimary || activePointerId !== null) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;

        if (dead) {
            window.location.reload();
            return;
        }

        activePointerId = event.pointerId;
        startX = event.clientX;
        startY = event.clientY;
        cancelled = false;
        pointerHeld = true;
        pointerSteer = 0;
        startJumpCharge();

        if (canvas.setPointerCapture) {
            try {
                canvas.setPointerCapture(event.pointerId);
            } catch (error) {
                // Synthetic pointer events may not support capture
            }
        }
        event.preventDefault();
    });

    canvas.addEventListener('pointermove', event => {
        if (event.pointerId !== activePointerId) return;

        const dx = event.clientX - startX;
        const dy = event.clientY - startY;

        if (!cancelled && dy > SWIPE_DOWN_THRESHOLD && dy > Math.abs(dx)) {
            cancelJumpCharge();
            cancelled = true;
        }

        if (Math.abs(dx) > SWIPE_HORIZONTAL_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
            forg.facingLeft = dx < 0;
            pointerSteer = dx < 0 ? -1 : 1;
        }

        event.preventDefault();
    });

    const endPointer = event => {
        if (event.pointerId !== activePointerId) return;
        activePointerId = null;
        pointerHeld = false;
        pointerSteer = 0;

        if (event.type === 'pointercancel') {
            abortJumpCharge();
        } else {
            releaseJumpCharge();
        }
        event.preventDefault();
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('contextmenu', event => event.preventDefault());
}

function setupKonamiTouchControls() {
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;

    window.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || !event.isPrimary || activePointerId !== null) return;

        activePointerId = event.pointerId;
        startX = event.clientX;
        startY = event.clientY;
        startTime = millis();
    });

    window.addEventListener('pointerup', event => {
        if (event.pointerId !== activePointerId) return;
        activePointerId = null;

        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        const distance = Math.hypot(dx, dy);
        const duration = millis() - startTime;

        if (distance < TAP_MAX_MOVE && duration < TAP_MAX_TIME) {
            const relativeY = event.clientY / window.innerHeight;

            if (relativeY < 1/3) {
                pushKonamiInput('a');
            } else if (relativeY > 2/3) {
                pushKonamiInput('b');
            } else {
                pushKonamiInput('start');
            }
            return;
        }

        if (Math.abs(dx) >= SWIPE_HORIZONTAL_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
            pushKonamiInput(dx < 0 ? 'left' : 'right');
        } else if (Math.abs(dy) >= SWIPE_DOWN_THRESHOLD) {
            pushKonamiInput(dy < 0 ? 'up' : 'down');
        }
    });

    window.addEventListener('pointercancel', event => {
        if (event.pointerId === activePointerId) {
            activePointerId = null;
        }
    });
}

function keyPressed(event) {
    recordKonamiKey(event);

    if (dead) {
        if (isKey(event, 'r')) {
            window.location.reload();
        }
        return;
    }

    const jumpKey = isKey(event, 'w') || isKey(event, 'ArrowUp');
    const cancelKey = isKey(event, 's') || isKey(event, 'ArrowDown');
    const leftKey = isKey(event, 'a') || isKey(event, 'ArrowLeft');
    const rightKey = isKey(event, 'd') || isKey(event, 'ArrowRight');

    if (jumpKey || cancelKey || leftKey || rightKey) {
        if (event && event.preventDefault) event.preventDefault();
    }

    if (cancelKey) cancelJumpCharge();
    if (jumpKey) startJumpCharge();
    if (leftKey) forg.facingLeft = true;
    if (rightKey) forg.facingLeft = false;
}

function getHoldDelta() {
    if (startedHold === null) return 0;
    return min(millis() - startedHold, HOLD_DELTA_CAP);
}

function keyReleased(event) {
    const jumpKey = isKey(event, 'w') || isKey(event, 'ArrowUp');
    if (!jumpKey) return;

    if (event && event.preventDefault) event.preventDefault();
    releaseJumpCharge();
}

// #endregion

// #region Power-ups
const isInvincibleActive = () =>      godMode || millis() < invincibleUntil;
const isJumpBoostActive  = () =>      millis() < jumpBoostUntil;
const isJetpackActive    = () =>      godMode || millis() < jetpackUntil;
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

function deactivatePowerup(type) {
    if (type === 'invincible') {
        invincibleUntil = 0;
    } else if (type === 'jump') {
        jumpBoostUntil = 0;
    } else if (type === 'jetpack') {
        jetpackUntil = 0;
    } else if (type === 'trajectory') {
        jumpVisUntil = 0;
    }
}

function removeIncompatiblePowerups(type) {
    for (const activeType of getActiveTimedPowerups()) {
        if (!canPowerupsCoexist(type, activeType)) {
            deactivatePowerup(activeType);
        }
    }
}

function collectPowerup(powerup) {
    const now = millis();
    const soundName = POWERUP_SOUNDS[powerup.type];

    if (soundName) {
        playSound(soundName, 0.62);
    }

    if (powerup.type === 'life') {
        lives = min(MAX_LIVES, lives + 1);
        spawnLifePickup();
        return;
    }

    if (powerup.type === 'barrier') {
        const surface = powerup.platformY + PLATFORM_HEIGHT/2;
        barriers.push({
            posX: width/2, posY: surface - BARRIER_DROP,
            w: width, h: 14, used: false
        });
        return;
    }

    // Newest power-up wins over incompatible active power-ups
    removeIncompatiblePowerups(powerup.type);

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
}

function updatePowerups() {
    const frogCenterY = forg.posY + forg.h/2;

    for (let i = powerups.length-1; i >= 0; i--) {
        const powerup = powerups[i];
        const dx = abs(powerup.posX - forg.posX);
        const dy = abs(powerup.posY - frogCenterY);

        if (dx < (powerup.w + forg.w)/2 && dy < (powerup.h + forg.h)/2) {
            collectPowerup(powerup);
            powerups.splice(i, 1);
        }
    }
}

// #endregion

// #region Enemy collisions & jetpack
function applyAlienKnockback(alien) {
    const frogCenterY = forg.posY + forg.h/2;
    const alienCenterY = alien.posY + alien.h/2;

    let dx = forg.posX - alien.posX;
    let dy = frogCenterY - alienCenterY;
    let length = Math.hypot(dx, dy);

    if (length < 0.001) {
        dx = 0;
        dy = 1;
        length = 1;
    }

    forg.velX += (dx / length) * ALIEN_KNOCKBACK_FORCE;
    forg.velY += (dy / length) * ALIEN_KNOCKBACK_FORCE;
}

function handleEnemyHit(enemy) {
    enemy.active = false;

    if (isInvincibleActive()) {
        playSound('enemyDeath', 0.65);
        spawnEnemyDeath(enemy);
    } else {
        playSound('hurt', 0.7);
        spawnBiteEffect();
        lives--;
        if (lives <= 0) {
            lives = 0;
            dead = true;
            playSound('gameOver', 0.8);
        }
    }
}

function applyJetpack() {
    jetpackThrusting = false;

    if (!isJetpackActive()) return;

    if (isKeyHeld('a') || isKeyHeld('ArrowLeft') || pointerSteer < 0) {
        forg.velX -= 0.3;
        forg.facingLeft = true;
    }
    if (isKeyHeld('d') || isKeyHeld('ArrowRight') || pointerSteer > 0) {
        forg.velX += 0.3;
        forg.facingLeft = false;
    }
    if (isKeyHeld('w') || isKeyHeld('ArrowUp') || pointerHeld) {
        jetpackThrusting = true;
        forg.velY += JETPACK_THRUST;
        forg.velY = min(forg.velY, JETPACK_MAX_SPEED);
        spawnJetpackFlames();
    }
}

// #endregion

// #region Particle system
function createParticleSystem() {
    const list = [];
    const MAX_PARTICLES = MOBILE_PERF ? 250 : 500;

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
    const boost = isJumpBoostActive() ? Math.SQRT2 : 1;
    let vy = forg.velY + forg.yJumpForce * multiplier * boost;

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
    if (!isJumpVisActive() || !forg.canJump()) return;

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

function updateSpaceBackdrop() {
    const delta = constrain(camY - lastPlanetCamY, -40, 40);
    lastPlanetCamY = camY;

    if (spaceAmount <= 0.01 || score < PLANET_MIN_SCORE) return;

    for (let i = 0; i < planets.length; i++) {
        const planet = planets[i];

        planet.x += planet.drift;
        planet.y += delta * planet.parallax;
        planet.rotation += planet.rotationSpeed;

        if (planet.x < -planet.radius*1.5) {
            planet.x = width + planet.radius*1.5;
        } else if (planet.x > width + planet.radius*1.5) {
            planet.x = -planet.radius*1.5;
        }

        if (planet.y > height + planet.radius*2) {
            planets[i] = createPlanet(-planet.radius*2 - random(0, height*0.5));
        } else if (planet.y < -planet.radius*4) {
            planets[i] = createPlanet(height + planet.radius*2 + random(0, height*0.5));
        }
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

function drawEmoji(key, x, y, size, fallback = null) {
    const img = emojiImages[key];
    const drawSize = size * EMOJI_SCALE;
    const source = img && (img.canvas || img.elt || img);

    if (source) {
        if (typeof drawingContext !== 'undefined' && drawingContext) {
            drawingContext.drawImage(
                source,
                x - drawSize/2,
                y - drawSize/2,
                drawSize,
                drawSize
            );
            return;
        }

        imageMode(CENTER);
        image(source, x, y, drawSize, drawSize);
        return;
    }

    const glyph = fallback || EMOJI_FALLBACKS[key];
    if (!glyph) return;

    textAlign(CENTER, CENTER);
    textSize(size);
    fill(255);
    noStroke();
    text(glyph, x, y);
}

function drawSpaceBackdrop() {
    if (spaceAmount <= 0.02) return;

    const planetFade = constrain((score - PLANET_MIN_SCORE)/PLANET_FADE_SCORE, 0, 1);
    if (planetFade > 0) {
        setGlobalAlpha(spaceAmount * planetFade);
        for (const planet of planets) drawPlanet(planet);
    }

    setGlobalAlpha(spaceAmount);
    drawMoon();
    setGlobalAlpha(1);
}

function drawPlanet(planet) {
    const { x, y, radius, color } = planet;

    if (planet.hasRing) {
        push();
        translate(x, y);
        rotate(planet.ringAngle);
        noFill();
        stroke(210, 225, 255, 170);
        strokeWeight(Math.max(1, radius*0.06));
        ellipse(
            0, 0,
            radius*2*planet.ringScale,
            radius*2*planet.ringScale*planet.ringSquash
        );
        pop();
    }

    noStroke();
    fill(color[0], color[1], color[2]);
    circle(x, y, radius*2);

    if (MOBILE_PERF) {
        fill(
            Math.min(255, color[0]*1.25),
            Math.min(255, color[1]*1.25),
            Math.min(255, color[2]*1.25),
            90
        );
        circle(x - radius*0.25, y - radius*0.22, radius*0.75);
        return;
    }

    const ctx = drawingContext;
    if (!ctx) return;

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TWO_PI);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(planet.rotation);

    const dark = `rgba(${floor(color[0]*0.62)}, ${floor(color[1]*0.62)}, ${floor(color[2]*0.62)}, 0.55)`;
    const light = `rgba(${floor(Math.min(255, color[0]*1.28))}, ${floor(Math.min(255, color[1]*1.28))}, ${floor(Math.min(255, color[2]*1.28))}, 0.35)`;

    if (planet.pattern === 'bands') {
        for (let i = -2; i <= 2; i++) {
            ctx.fillStyle = i % 2 === 0 ? dark : light;
            ctx.fillRect(-radius, i*radius*0.36, radius*2, radius*0.22);
        }
    } else if (planet.pattern === 'spots') {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(-radius*0.3, -radius*0.2, radius*0.24, 0, TWO_PI);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(radius*0.28, radius*0.22, radius*0.18, 0, TWO_PI);
        ctx.fill();

        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(radius*0.15, -radius*0.35, radius*0.14, 0, TWO_PI);
        ctx.fill();
    } else if (planet.pattern === 'caps') {
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(0, -radius*0.72, radius*0.65, 0, TWO_PI);
        ctx.fill();

        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(0, radius*0.7, radius*0.55, 0, TWO_PI);
        ctx.fill();
    }

    ctx.restore();
}

function drawMoon() {
    if (score < MOON_MIN_SCORE || score > MOON_MAX_SCORE) return;

    const fadeIn = constrain((score - MOON_MIN_SCORE)/20, 0, 1);
    const fadeOut = constrain((MOON_MAX_SCORE - score)/20, 0, 1);
    const alpha = 255 * Math.min(fadeIn, fadeOut);
    if (alpha <= 0) return;

    const progress = constrain(
        (score - MOON_MIN_SCORE) / (MOON_MAX_SCORE - MOON_MIN_SCORE),
        0, 1
    );
    const x = width*0.22;
    const y = lerp(60, height + 80, progress);
    const radius = 48;

    noStroke();
    fill(220, 230, 255, alpha*0.15);
    circle(x, y, radius*2.5);
    fill(232, 236, 246, alpha);
    circle(x, y, radius*2);
    fill(200, 208, 224, alpha*0.7);
    circle(x - radius*0.3, y - radius*0.25, radius*0.42);
    circle(x + radius*0.28, y + radius*0.12, radius*0.3);
    circle(x - radius*0.05, y + radius*0.42, radius*0.22);
}

function drawStars() {
    if (spaceAmount <= 0.01) return;

    noStroke();

    if (MOBILE_PERF) {
        fill(255, 255, 255, 255*spaceAmount);
        for (const star of stars) {
            circle(star.x, star.y, star.size);
        }
        return;
    }

    for (const star of stars) {
        const twinkle = 0.55 + 0.45*sin(frameCount*0.03*star.speed + star.phase);
        fill(255, 255, 255, 255*spaceAmount*twinkle);
        circle(star.x, star.y, star.size);
    }
}

function drawClouds() {
    if (spaceAmount >= 0.99) return;

    setGlobalAlpha(1 - spaceAmount);

    const span = height*0.75;
    for (const cloud of clouds) {
        let y = cloud.y + camY*0.05*cloud.layer;
        y = ((y % span) + span) % span + 10;

        drawEmoji('cloud', cloud.x, y, cloud.size);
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
    drawSpaceBackdrop();

    if (spaceAmount < 0.995) {
        setGlobalAlpha(1 - spaceAmount);
        drawEmoji('sun', 4*width/5, height/5, 80);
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
        drawEmoji(powerup.type, x, y + 1, 20, info.icon);
    }
}

function drawRedCross(x, y, radius, weight) {
    stroke(255, 55, 55);
    strokeWeight(weight);
    line(x - radius, y - radius, x + radius, y + radius);
    line(x + radius, y - radius, x - radius, y + radius);
    noStroke();
}

function drawLives() {
    const spacing = 36;
    for (let i = 0; i < MAX_LIVES; i++) {
        const x = width/2 + (i - (MAX_LIVES-1)/2)*spacing;
        const y = 23;

        drawEmoji('frog', x, y, 24);

        if (i >= lives) {
            drawRedCross(x, y, 10, 3);
        }
    }
}

function drawPowerupTimers() {
    const entries = [];

    if (godMode) {
        entries.push({ icon: null, text: "GOD" });
    }
    if (isInvincibleActive()) {
        entries.push({
            icon: 'invincible',
            text: godMode ? "∞" : secondsLeft(invincibleUntil) + "s"
        });
    }
    if (isJumpBoostActive()) {
        entries.push({ icon: 'jump', text: secondsLeft(jumpBoostUntil) + "s" });
    }
    if (isJetpackActive()) {
        entries.push({
            icon: 'jetpack',
            text: godMode ? "∞" : secondsLeft(jetpackUntil) + "s"
        });
    }
    if (isJumpVisActive()) {
        entries.push({ icon: 'trajectory', text: secondsLeft(jumpVisUntil) + "s" });
    }
    if (barriers.length > 0) {
        entries.push({ icon: 'barrier', text: String(barriers.length) });
    }
    if (entries.length === 0) return;

    const iconSize = 12;
    const iconGap = 3;
    const itemGap = 14;
    const y = 52;

    textSize(12);
    fill(255);
    noStroke();

    const widths = entries.map(entry => {
        const iconWidth = entry.icon ? iconSize + iconGap : 0;
        return iconWidth + textWidth(entry.text);
    });
    const totalWidth = widths.reduce((total, width) => total + width, 0) +
        itemGap * (entries.length - 1);

    let x = width/2 - totalWidth/2;

    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];

        if (entry.icon) {
            drawEmoji(
                entry.icon,
                x + iconSize/2, y, iconSize,
                POWERUP_INFO[entry.icon] ? POWERUP_INFO[entry.icon].icon : null
            );
            x += iconSize + iconGap;
        }

        textAlign(LEFT, CENTER);
        text(entry.text, x, y);
        x += textWidth(entry.text) + itemGap;
    }
}

function drawHud(elapsedTime) {
    fill(255);
    noStroke();
    textAlign(LEFT);
    textSize(20);
    text("Score: " + score.toFixed(2), 20, 30);
    textSize(10);
    text("Best: " + highscore.toFixed(2), 35, 44);
    drawEmoji('invincible', 26, 40, 11, POWERUP_INFO.invincible.icon);

    textSize(15);
    textAlign(RIGHT);
    text((elapsedTime*0.001).toFixed(2), width-24, 30);
    drawEmoji('clock', width-13, 24, 14);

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

    const titleY = height/2 - 28;
    const frogY = height/2 + 28;

    textSize(50);
    textAlign(CENTER, CENTER);
    fill(100, 50, 50);
    text("FORG IS KIL", width/2+2, titleY+2);
    fill(255, 50, 50);
    text("FORG IS KIL", width/2, titleY);
    drawEmoji('frog', width/2, frogY, 50);
    drawRedCross(width/2, frogY, 18, 4);

    textSize(14);
    fill(255);
    text("Tap or press R to restart", width/2, height/2 + 80);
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
        jetpackThrusting = false;
        updateAudio();
        drawDeathScreen();
        return;
    }

    // Update
    applyJetpack();
    forg.update();

    calculateScore();
    const inSpace = updateSpace();
    updateAudio();

    updatePowerups();
    particleSystem.update();
    updateEnemies(inSpace);
    updateClouds();
    updateBirds(inSpace);

    // Camera
    const camDelta = camY - forg.posY + CAM_TARGET;
    const catchingUp = camDelta < 0;
    const snapTarget =
        (isJumpBoostActive() ? CAM_EASE_BONUS_JUMP : 0) +
        (isJetpackActive() ? CAM_EASE_BONUS_JETPACK : 0);

    camSnap += (snapTarget - camSnap) * CAM_SNAP_EASE;

    const baseEase = camDelta > 0 ? CAM_EASE * 3 : CAM_EASE;
    const snapEase = catchingUp ? camSnap * 3 : 0;
    camY -= camDelta * (baseEase + snapEase);
    updateSpaceBackdrop();

    // Platform gaps widen as gravity drops in space
    const platformSpacing = getPlatformSpacing();
    if (forg.posY > highestPlatform - 2*platformSpacing) {
        const maxGap = getMaxPlatformGap();
        const gap = Math.min(
            platformSpacing + random(0, platformSpacing/3),
            maxGap
        );

        const previousPlatform = platforms[platforms.length-1];
        const nextY = highestPlatform + gap;
        const platform = createPlatform(nextY, previousPlatform.posX);

        platforms.push(platform);
        highestPlatform = nextY;
        maybeAddPowerup(platform);
    }

    // Display
    drawSkyAndWeather();

    // Draw world
    push();
    translate(0, camY);

    const groundY = height + camY;
    if (groundY < height + 350) drawMountains();
    if (groundY < height + 180) {
        drawGround();
        drawTrees();
    }

    for (let plat of platforms) {
        const screenY = height - plat.posY + camY;
        if (screenY < -PLATFORM_HEIGHT || screenY > height + PLATFORM_HEIGHT) continue;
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
