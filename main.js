// ============================================
// 星云流体粒子动画系统
// ============================================

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// 设置画布尺寸
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ============================================
// 配置参数
// ============================================
const CONFIG = {
    particleCount: 2000,           // 粒子数量
    mouseRadius: 150,              // 鼠标引力场半径
    mouseStrength: 0.3,            // 鼠标引力强度
    particleSpeed: 0.5,            // 基础粒子速度
    friction: 0.95,                // 摩擦力系数
    trailDecay: 0.05,              // 拖尾衰减速度
    connectionDistance: 120,       // 粒子连接距离
    maxVelocity: 5,                // 最大速度限制
    colorShiftSpeed: 0.002,        // 颜色变化速度
    explosionForce: 18,            // 冲击波斥力强度
    explosionRadius: 230,          // 冲击波范围
    explosionWhiteTime: 22,        // 粒子白色/金色残留帧数
    explosionColorMode: "gold",    // gold or white
    // 音频可视化参数
    audioSensitivity: 2.5,         // 音频敏感度
    vibrationIntensity: 1.0,       // 震动强度倍数
    clickDecayRate: 0.95,          // 点击频率衰减率
    clickBoostTime: 30,            // 点击后增强持续时间（帧）
};

// ============================================
// 鼠标交互状态
// ============================================
const mouse = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    active: false
};

canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
});

canvas.addEventListener('mouseleave', () => {
    mouse.active = false;
});

// ============================================
// 音频可视化系统
// ============================================
let audioContext = null;
let analyser = null;
let microphone = null;
let audioStream = null;
let audioSource = null;
let dataArray = null;
let currentAudioIntensity = 0;
let smoothedIntensity = 0;

// 可视化模式：'mic' | 'system' | 'click' | 'none'
let visualizationMode = 'none';

// 点击频率检测
let clickTimes = [];
let clickIntensity = 0;
const CLICK_WINDOW = 1000; // 1秒窗口

// 初始化音频分析器
function initAudioAnalyzer() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        dataArray = new Uint8Array(analyser.frequencyBinCount);
    }
}

// 启用麦克风输入
async function startMicrophone() {
    try {
        initAudioAnalyzer();
        const stream = await navigator.mediaDevices.getUserMedia({ 
            audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false
            } 
        });
        
        // 停止之前的流
        if (audioStream) {
            audioStream.getTracks().forEach(track => track.stop());
        }
        if (microphone) {
            microphone.disconnect();
        }
        
        audioStream = stream;
        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);
        visualizationMode = 'mic';
        updateModeStatus('麦克风输入');
        document.getElementById('startMic').disabled = true;
        document.getElementById('useClickMode').disabled = false;
    } catch (err) {
        console.error('无法访问麦克风:', err);
        alert('无法访问麦克风，请检查权限设置');
    }
}

// 启用系统音频（需要用户手动选择音频源）
async function startSystemAudio() {
    try {
        initAudioAnalyzer();
        // 注意：浏览器无法直接捕获系统音频，需要用户通过屏幕共享或虚拟音频设备
        // 这里提供一个提示
        alert('浏览器无法直接捕获系统音频。\n\n解决方案：\n1. 使用虚拟音频线缆（如 VB-Audio Cable）\n2. 将系统音频路由到虚拟输入\n3. 然后使用"启用麦克风输入"功能\n\n或者切换到"点击频率模式"来体验节奏可视化。');
    } catch (err) {
        console.error('系统音频初始化失败:', err);
    }
}

// 切换到点击频率模式
function switchToClickMode() {
    if (audioStream) {
        audioStream.getTracks().forEach(track => track.stop());
        audioStream = null;
    }
    if (microphone) {
        microphone.disconnect();
        microphone = null;
    }
    visualizationMode = 'click';
    clickTimes = [];
    clickIntensity = 0;
    updateModeStatus('点击频率模式');
    document.getElementById('startMic').disabled = false;
    document.getElementById('useClickMode').disabled = true;
}

// 更新模式状态显示
function updateModeStatus(mode) {
    document.getElementById('modeStatus').textContent = mode;
}

// 更新强度显示
function updateIntensityDisplay(intensity) {
    const percentage = Math.min(100, Math.floor(intensity * 100));
    document.getElementById('intensityStatus').textContent = percentage + '%';
    document.getElementById('intensityMeter').style.width = percentage + '%';
}

// 分析音频数据
function analyzeAudio() {
    if (visualizationMode === 'mic' && analyser) {
        try {
            analyser.getByteFrequencyData(dataArray);
            
            // 计算平均强度
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
            }
            currentAudioIntensity = (sum / dataArray.length) / 255;
            
            // 平滑处理
            smoothedIntensity = smoothedIntensity * 0.7 + currentAudioIntensity * 0.3;
        } catch (e) {
            // 如果音频分析失败，逐渐衰减
            smoothedIntensity *= 0.95;
        }
    } else if (visualizationMode === 'click') {
        // 点击频率模式：根据点击频率计算强度
        const now = Date.now();
        clickTimes = clickTimes.filter(time => now - time < CLICK_WINDOW);
        
        // 点击频率（每秒点击次数）
        const clickRate = clickTimes.length;
        // 转换为强度（0-1），最大10次/秒对应强度1.0
        const newIntensity = Math.min(1.0, clickRate / 10);
        
        // 平滑处理，但允许快速响应
        if (newIntensity > clickIntensity) {
            clickIntensity = newIntensity;
        } else {
            clickIntensity *= CONFIG.clickDecayRate;
        }
        
        smoothedIntensity = clickIntensity;
    } else {
        smoothedIntensity *= 0.95; // 逐渐衰减
    }
    
    // 确保强度在合理范围内
    smoothedIntensity = Math.max(0, Math.min(1, smoothedIntensity));
    
    updateIntensityDisplay(smoothedIntensity);
}

// 事件监听器
document.getElementById('startMic').addEventListener('click', startMicrophone);
document.getElementById('startSystemAudio').addEventListener('click', startSystemAudio);
document.getElementById('useClickMode').addEventListener('click', switchToClickMode);

// ============================================
// 冲击波相关
// ============================================
let lastExplosionFrame = -Infinity;
let lastExplosionPos = {x: 0, y: 0};
let globalFrameCount = 0;

function triggerExplosion(x, y) {
    lastExplosionFrame = globalFrameCount;
    lastExplosionPos = { x, y };
    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        // 计算方向
        let dx = p.x - x;
        let dy = p.y - y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        // 避免除以0
        if (dist < 0.01) {
            // 随机方向
            const angle = Math.random() * Math.PI * 2;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            dist = 1;
        } else {
            dx /= dist;
            dy /= dist;
        }
        // 近中心的推力强，边缘弱，超过爆炸半径无推力
        const rFactor = Math.max(0, 1 - dist / CONFIG.explosionRadius);
        // 强烈斥力效果
        const force = CONFIG.explosionForce * rFactor * (0.7 + 0.6 * Math.random());
        p.vx += dx * force;
        p.vy += dy * force;
        // 标记进入"爆炸高亮"模式，记录高亮的逐步消失进度
        p.exploding = true;
        p.explodeTimer = CONFIG.explosionWhiteTime + Math.floor(Math.random() * 7);
    }
}

// 鼠标点击事件监听
canvas.addEventListener('mousedown', (e) => {
    // 只响应左键
    if (e.button === 0) {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        triggerExplosion(mouse.x, mouse.y);
        
        // 记录点击时间（用于点击频率模式）
        if (visualizationMode === 'click') {
            clickTimes.push(Date.now());
            // 增强点击强度
            clickIntensity = Math.min(1.0, clickIntensity + 0.3);
        }
    }
});

// ============================================
// 粒子类
// ============================================
class Particle {
    constructor() {
        this.reset();
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.exploding = false; // 是否处于爆炸高亮期
        this.explodeTimer = 0;  // 高亮剩余帧
    }

    reset() {
        // 随机初始位置
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        // 随机初始速度
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * CONFIG.particleSpeed + 0.1;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        // 颜色相位（用于动态颜色变化）
        this.colorPhase = Math.random() * Math.PI * 2;
        // 粒子大小
        this.size = Math.random() * 1.5 + 0.5;
        // 爆炸高亮
        this.exploding = false;
        this.explodeTimer = 0;
    }

    // 更新粒子状态
    update() {
        // 爆炸高亮帧计数
        if (this.exploding && this.explodeTimer > 0) {
            this.explodeTimer--;
            if (this.explodeTimer <= 0) {
                this.exploding = false;
            }
        }

        // 音频震动效果
        const vibration = smoothedIntensity * CONFIG.vibrationIntensity;
        if (vibration > 0.01) {
            // 根据音频强度添加随机震动
            const vibrationForce = vibration * CONFIG.audioSensitivity;
            const randomAngle = Math.random() * Math.PI * 2;
            this.vx += Math.cos(randomAngle) * vibrationForce * (0.5 + Math.random() * 0.5);
            this.vy += Math.sin(randomAngle) * vibrationForce * (0.5 + Math.random() * 0.5);
        }

        // 计算鼠标引力
        if (mouse.active) {
            const dx = mouse.x - this.x;
            const dy = mouse.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < CONFIG.mouseRadius && distance > 0) {
                // 引力计算（距离越近，引力越强）
                const force = (CONFIG.mouseRadius - distance) / CONFIG.mouseRadius;
                const angle = Math.atan2(dy, dx);
                
                // 应用引力加速度
                this.vx += Math.cos(angle) * force * CONFIG.mouseStrength;
                this.vy += Math.sin(angle) * force * CONFIG.mouseStrength;
            }
        }

        // 应用摩擦力
        this.vx *= CONFIG.friction;
        this.vy *= CONFIG.friction;

        // 限制最大速度（根据音频强度动态调整）
        const maxVel = CONFIG.maxVelocity * (1 + vibration * 0.5);
        const velocity = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (velocity > maxVel) {
            this.vx = (this.vx / velocity) * maxVel;
            this.vy = (this.vy / velocity) * maxVel;
        }

        // 更新位置
        this.x += this.vx;
        this.y += this.vy;

        // 边界处理（循环边界）
        if (this.x < 0) this.x = canvas.width;
        if (this.x > canvas.width) this.x = 0;
        if (this.y < 0) this.y = canvas.height;
        if (this.y > canvas.height) this.y = 0;

        // 更新颜色相位（根据音频强度加速）
        this.colorPhase += CONFIG.colorShiftSpeed * (1 + vibration * 0.5);
    }

    // 获取当前颜色
    getColor() {
        // 判断爆炸高亮
        if (this.exploding && this.explodeTimer > 0) {
            let t = this.explodeTimer / CONFIG.explosionWhiteTime;
            t = Math.max(0, Math.min(1, t));
            // 0时为原色，1时为白色/金色
            let highlightColor;
            if (CONFIG.explosionColorMode === "gold") {
                // 亮金色 + 白色融合
                highlightColor = {
                    r: Math.floor(255 * (0.7 + 0.3 * t)),
                    g: Math.floor(215 * (0.5 + 0.5 * t)),
                    b: Math.floor(60 * (0.5 + 0.5 * t))
                };
            } else {
                highlightColor = {r:255, g:255, b:255};
            }

            // 原色
            const baseColor = this.getNeonColorRGB();
            // 插值
            const r = highlightColor.r * t + baseColor.r * (1 - t);
            const g = highlightColor.g * t + baseColor.g * (1 - t);
            const b = highlightColor.b * t + baseColor.b * (1 - t);
            return `rgba(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)},0.88)`;
        }
        // 正常霓虹色
        const rgb = this.getNeonColorRGB();
        return `rgba(${Math.floor(rgb.r)},${Math.floor(rgb.g)},${Math.floor(rgb.b)},0.8)`;
    }

    // 供插值用的霓虹原色
    getNeonColorRGB() {
        // 赛博霓虹色谱
        const r = Math.sin(this.colorPhase) * 0.5 + 0.5;
        const g = Math.sin(this.colorPhase + Math.PI * 2 / 3) * 0.5 + 0.5;
        const b = Math.sin(this.colorPhase + Math.PI * 4 / 3) * 0.5 + 0.5;
        const cyan = { r: 0, g: 255, b: 255 };
        const violet = { r: 138, g: 43, b: 226 };
        const electricBlue = { r: 0, g: 191, b: 255 };
        const color1 = this.interpolateColor(cyan, violet, r);
        const color2 = this.interpolateColor(violet, electricBlue, g);
        return this.interpolateColor(color1, color2, b);
    }

    // 颜色插值函数
    interpolateColor(color1, color2, t) {
        return {
            r: color1.r + (color2.r - color1.r) * t,
            g: color1.g + (color2.g - color1.g) * t,
            b: color1.b + (color2.b - color1.b) * t
        };
    }

    draw() {
        // 根据音频强度调整粒子大小和发光效果
        const vibration = smoothedIntensity * CONFIG.vibrationIntensity;
        const sizeMultiplier = 1 + vibration * 0.5;
        const glowIntensity = 12 + vibration * 8;
        
        ctx.fillStyle = this.getColor();
        ctx.shadowBlur = glowIntensity;
        ctx.shadowColor = this.getColor();
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * sizeMultiplier, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

// ============================================
// 粒子系统初始化
// ============================================
const particles = [];
for (let i = 0; i < CONFIG.particleCount; i++) {
    particles.push(new Particle());
}

// ============================================
// 绘制背景（深邃的午夜黑 + 径向渐变）
// ============================================
function drawBackground() {
    const gradient = ctx.createRadialGradient(
        canvas.width / 2,
        canvas.height / 2,
        0,
        canvas.width / 2,
        canvas.height / 2,
        Math.max(canvas.width, canvas.height) / 2
    );
    
    gradient.addColorStop(0, 'rgba(10, 10, 30, 0.3)');
    gradient.addColorStop(0.5, 'rgba(5, 5, 15, 0.5)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 1)');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// ============================================
// 绘制粒子连接线（增强流体感）
// ============================================
function drawConnections() {
    const vibration = smoothedIntensity * CONFIG.vibrationIntensity;
    const connectionDistance = CONFIG.connectionDistance * (1 + vibration * 0.3);
    
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < connectionDistance) {
                const opacity = (1 - distance / connectionDistance) * (0.2 + vibration * 0.15);
                ctx.strokeStyle = `rgba(0, 255, 255, ${opacity})`;
                ctx.lineWidth = 0.5 + vibration * 0.3;
                ctx.beginPath();
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
            }
        }
    }
}

// ============================================
// 绘制鼠标光晕效果
// ============================================
function drawMouseGlow() {
    if (!mouse.active) return;
    
    const vibration = smoothedIntensity * CONFIG.vibrationIntensity;
    const radiusMultiplier = 1 + vibration * 0.3;
    const opacityMultiplier = 1 + vibration * 0.5;
    
    // 外圈光晕
    const gradient1 = ctx.createRadialGradient(
        mouse.x, mouse.y, 0,
        mouse.x, mouse.y, CONFIG.mouseRadius * radiusMultiplier
    );
    gradient1.addColorStop(0, `rgba(0, 255, 255, ${0.4 * opacityMultiplier})`);
    gradient1.addColorStop(0.5, `rgba(138, 43, 226, ${0.2 * opacityMultiplier})`);
    gradient1.addColorStop(1, 'rgba(0, 255, 255, 0)');
    
    ctx.fillStyle = gradient1;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, CONFIG.mouseRadius * radiusMultiplier, 0, Math.PI * 2);
    ctx.fill();
    
    // 内圈高亮
    const innerRadius = 30 * (1 + vibration * 0.5);
    const gradient2 = ctx.createRadialGradient(
        mouse.x, mouse.y, 0,
        mouse.x, mouse.y, innerRadius
    );
    gradient2.addColorStop(0, `rgba(255, 255, 255, ${0.6 * opacityMultiplier})`);
    gradient2.addColorStop(1, 'rgba(0, 255, 255, 0)');
    
    ctx.fillStyle = gradient2;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, innerRadius, 0, Math.PI * 2);
    ctx.fill();
}

// ============================================
// 绘制爆炸冲击波环
// ============================================
function drawExplosionRing() {
    const explosionAge = globalFrameCount - lastExplosionFrame;
    if (explosionAge > 0 && explosionAge < 38) {
        // 半径从0扩散到 explosionRadius+60
        const maxR = CONFIG.explosionRadius + 60;
        const radius = (explosionAge / 38) * maxR;
        const alpha = Math.max(0, 0.28 - explosionAge / 45);

        let color;
        if (CONFIG.explosionColorMode === "gold") {
            color = `rgba(255, 206, 95, ${alpha})`;
        } else {
            color = `rgba(255,255,255,${alpha})`;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(lastExplosionPos.x, lastExplosionPos.y, radius, 0, Math.PI * 2);
        ctx.lineWidth = 6 + 6 * Math.pow(1 - explosionAge/38,0.7);
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 25;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

// ============================================
// 主动画循环
// ============================================
function animate() {
    globalFrameCount++;
    
    // 分析音频数据（每帧更新）
    analyzeAudio();
    
    // 拖尾
    ctx.fillStyle = `rgba(0, 0, 0, ${CONFIG.trailDecay})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 背景
    drawBackground();

    // 更新所有粒子
    for (let i = 0; i < particles.length; i++) particles[i].update();

    // 画连接线
    drawConnections();

    // 粒子
    for (let i = 0; i < particles.length; i++) particles[i].draw();

    // 爆炸外扩透明光环
    drawExplosionRing();

    // 鼠标光晕
    drawMouseGlow();
    
    requestAnimationFrame(animate);
}

// ============================================
// 启动动画
// ============================================
animate();

