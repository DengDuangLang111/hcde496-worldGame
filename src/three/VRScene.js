import * as THREE from 'three';
import { TURN_TIME_LIMIT } from '../utils/constants';

export default class VRScene {
  constructor(container) {
    this.container = container;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.players = [];
    this.wordSpheres = [];
    this.sphereConnections = []; // { line, idxA, idxB }
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.isSelectingPlayer = false;
    this.hoveredPlayer = null;
    this.currentTurnIndex = 0;
    this.animationId = null;

    // Callbacks
    this.onPlayerSelected = null;

    this._onResize = this._onResize.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onClick = this._onClick.bind(this);
  }

  init() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x000a15, 0.008);

    this.camera = new THREE.PerspectiveCamera(
      75, this.container.clientWidth / this.container.clientHeight, 0.1, 1000
    );
    this.camera.position.set(0, 5, 9);
    this.camera.lookAt(0, 1, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setClearColor(0x000a15);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this._setupLights();
    this._setupEnvironment();

    window.addEventListener('resize', this._onResize);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('click', this._onClick);

    this._animate();
  }

  dispose() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('click', this._onClick);
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0x404060, 0.6);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 0.8);
    key.position.set(5, 10, 5);
    key.castShadow = true;
    this.scene.add(key);

    const rim1 = new THREE.PointLight(0x00c8ff, 1.5, 30);
    rim1.position.set(0, 5, -8);
    this.scene.add(rim1);

    const rim2 = new THREE.PointLight(0x00ff88, 1.2, 30);
    rim2.position.set(0, 5, 8);
    this.scene.add(rim2);

    const center = new THREE.SpotLight(0xffffff, 1, 20, Math.PI / 6);
    center.position.set(0, 10, 0);
    center.target.position.set(0, 0, 0);
    this.scene.add(center);
    this.scene.add(center.target);

    const fill = new THREE.HemisphereLight(0x00c8ff, 0x000a15, 0.4);
    this.scene.add(fill);
  }

  _setupEnvironment() {
    // Grid
    const grid = new THREE.GridHelper(50, 50, 0x00c8ff, 0x003344);
    grid.position.y = -1;
    grid.material.opacity = 0.2;
    grid.material.transparent = true;
    this.scene.add(grid);

    // Particles
    const geo = new THREE.BufferGeometry();
    const count = 300;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 40;
      positions[i + 1] = Math.random() * 15;
      positions[i + 2] = (Math.random() - 0.5) * 40;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x00c8ff, size: 0.05, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(new THREE.Points(geo, mat));

    // Central platform — low, between players, out of line of sight
    const platGeo = new THREE.CylinderGeometry(3, 3, 0.2, 64);
    const platMat = new THREE.MeshPhongMaterial({
      color: 0x00c8ff, transparent: true, opacity: 0.15,
      emissive: 0x00c8ff, emissiveIntensity: 0.3,
    });
    this.platform = new THREE.Mesh(platGeo, platMat);
    this.platform.position.y = 0.3;
    this.scene.add(this.platform);

    // Ring
    const ringGeo = new THREE.TorusGeometry(3.2, 0.1, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88, transparent: true, opacity: 0.5,
    });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.position.y = 0.3;
    this.ring.rotation.x = Math.PI / 2;
    this.scene.add(this.ring);
  }

  // --- Player Avatars ---

  createPlayerAvatar(playerData, isLocal = false) {
    const group = new THREE.Group();

    if (isLocal) {
      group.userData = { timer: null, playerData, isLocal: true };
      this.players.push(group);
      return group;
    }

    const w = 2, h = 2.5;
    const cardGeo = new THREE.PlaneGeometry(w, h);
    const cardMat = new THREE.MeshPhongMaterial({
      color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    });
    group.add(new THREE.Mesh(cardGeo, cardMat));

    // Card texture
    const canvas = this._renderCardCanvas(playerData, null);
    const texture = new THREE.CanvasTexture(canvas);
    const texMat = new THREE.MeshBasicMaterial({
      map: texture, transparent: true, side: THREE.DoubleSide,
    });
    const textureCard = new THREE.Mesh(cardGeo, texMat);
    textureCard.position.z = 0.01;
    group.add(textureCard);

    // Border glow
    const borderGeo = new THREE.PlaneGeometry(w + 0.1, h + 0.1);
    const borderMat = new THREE.MeshBasicMaterial({
      color: playerData.color, transparent: true, opacity: 0.3, side: THREE.DoubleSide,
    });
    const border = new THREE.Mesh(borderGeo, borderMat);
    border.position.z = -0.01;
    group.add(border);

    // Timer ring
    const timerGeo = new THREE.RingGeometry(1.2, 1.4, 64);
    const timerMat = new THREE.MeshBasicMaterial({
      color: 0xff6600, transparent: true, opacity: 0, side: THREE.DoubleSide,
    });
    const timer = new THREE.Mesh(timerGeo, timerMat);
    timer.position.y = 1.8;
    group.add(timer);

    group.userData = {
      card: cardMat, textureCard, border, timer,
      playerData, isLocal: false, countdownInterval: null,
    };

    this.players.push(group);
    this.scene.add(group);
    return group;
  }

  positionRemotePlayers(startIndex) {
    const remote = this.players.slice(startIndex);
    const radius = 6;
    const arcStart = -Math.PI / 2.5;
    const arcEnd = Math.PI / 2.5;
    const step = (arcEnd - arcStart) / (remote.length - 1 || 1);

    remote.forEach((avatar, i) => {
      const angle = arcStart + step * i;
      avatar.position.set(Math.sin(angle) * radius, 2.5, -Math.cos(angle) * radius);
      avatar.lookAt(0, 1, 0);
    });
  }

  // --- Word Spheres ---

  createWordSphere(word, position, color) {
    const SPHERE_RADIUS = 0.4;

    const geo = new THREE.IcosahedronGeometry(SPHERE_RADIUS, 2);
    const mat = new THREE.MeshPhongMaterial({
      color, emissive: color, emissiveIntensity: 0.4,
      transparent: true, opacity: 0.85, shininess: 100,
    });
    const sphere = new THREE.Mesh(geo, mat);
    sphere.position.copy(position);

    // Glow
    const glowGeo = new THREE.SphereGeometry(SPHERE_RADIUS * 0.65, 32, 32);
    const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3 });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    sphere.add(glow);

    // Label — positioned above sphere
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText(word, 128, 70);

    const tex = new THREE.CanvasTexture(canvas);
    const labelGeo = new THREE.PlaneGeometry(2, 1);
    const labelMat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.DoubleSide,
    });
    const label = new THREE.Mesh(labelGeo, labelMat);
    label.position.y = 0.9;
    sphere.add(label);

    this.scene.add(sphere);

    // Assign a unique orbit slot so spheres don't stack
    const slotAngle = this.wordSpheres.length * (Math.PI * 2 / 8) +
      (Math.random() - 0.5) * 0.3;
    const orbitR = 1.8 + (this.wordSpheres.length % 2) * 0.6;

    sphere.userData = {
      word, floatOffset: Math.random() * Math.PI * 2,
      baseY: 0.8, targetScale: 1, radius: SPHERE_RADIUS,
      slotAngle, orbitR,
      velocity: new THREE.Vector3(0, 0, 0),
      label, glow,
    };

    // Initial velocity toward the low center
    const CENTER = new THREE.Vector3(0, 0.8, 0);
    const toCenter = CENTER.clone().sub(position).normalize();
    sphere.userData.velocity = toCenter.multiplyScalar(0.05);

    this.wordSpheres.push(sphere);
    return sphere;
  }

  connectSpheres(idxA, idxB) {
    const sA = this.wordSpheres[idxA];
    const sB = this.wordSpheres[idxB];
    if (!sA || !sB) return;

    const color = sB.userData.glow
      ? sB.material.color.getHex()
      : 0x00c8ff;

    const points = [sA.position.clone(), sB.position.clone()];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color, transparent: true, opacity: 0,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);

    // Fade in
    let opacity = 0;
    const anim = () => {
      if (opacity < 0.6) {
        opacity += 0.03;
        mat.opacity = opacity;
        requestAnimationFrame(anim);
      }
    };
    anim();

    this.sphereConnections.push({ line, geo, idxA, idxB });
  }

  // --- Turn visual ---

  showTimerOnPlayer(index) {
    this.players.forEach(p => {
      if (p.userData.timer) p.userData.timer.material.opacity = 0;
    });
    const avatar = this.players[index];
    if (avatar && avatar.userData.timer) {
      avatar.userData.timer.material.opacity = 0.7;
    }
  }

  updateCardTimer(index, timeLeft) {
    const avatar = this.players[index];
    if (!avatar || avatar.userData.isLocal) return;

    const canvas = this._renderCardCanvas(avatar.userData.playerData, timeLeft);
    const texture = new THREE.CanvasTexture(canvas);
    avatar.userData.textureCard.material.map = texture;
    avatar.userData.textureCard.material.needsUpdate = true;
  }

  // --- Player selection ---

  enableSelection(currentTurnIdx) {
    this.isSelectingPlayer = true;
    this.currentTurnIndex = currentTurnIdx;
    this.players.forEach((p, i) => {
      if (!p.userData.isLocal && i !== currentTurnIdx && p.userData.border) {
        p.userData.border.material.opacity = 0.6;
      }
    });
  }

  disableSelection() {
    this.isSelectingPlayer = false;
    document.body.style.cursor = 'default';
    this.players.forEach(p => {
      if (p.userData.border) {
        p.userData.border.material.opacity = 0.3;
      }
      p.scale.set(1, 1, 1);
    });
    this.hoveredPlayer = null;
  }

  getPlayerPosition(index) {
    const p = this.players[index];
    if (!p) return new THREE.Vector3(0, 1, 4);
    if (p.userData.isLocal) return new THREE.Vector3(0, 1, 4);
    return p.position.clone();
  }

  // --- Private helpers ---

  _renderCardCanvas(playerData, timeLeft) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');

    const hex = '#' + playerData.color.toString(16).padStart(6, '0');
    const darkHex = '#' + Math.floor(playerData.color * 0.4).toString(16).padStart(6, '0');
    const grad = ctx.createLinearGradient(0, 0, 0, 640);
    grad.addColorStop(0, hex);
    grad.addColorStop(1, darkHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 640);

    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 632);

    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(256, 220, 110, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(256, 220, 100, 0, Math.PI * 2);
    ctx.fill();

    if (timeLeft !== null && timeLeft > 0) {
      ctx.strokeStyle = timeLeft < 2 ? '#ff4444' : '#ff6600';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(256, 220, 115, -Math.PI / 2,
        -Math.PI / 2 + (timeLeft / (TURN_TIME_LIMIT / 1000)) * Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = timeLeft < 2 ? '#ff4444' : '#ff6600';
      ctx.font = 'bold 36px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(Math.ceil(timeLeft) + 's', 256, 90);
    }

    ctx.font = 'bold 140px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(playerData.avatar, 256, 260);

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(40, 400, 432, 80);

    ctx.fillStyle = 'white';
    ctx.font = 'bold 52px Arial';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillText(playerData.name, 256, 455);

    ctx.shadowBlur = 5;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 28px Arial';
    ctx.fillText(timeLeft !== null ? '\u25CF Thinking...' : '\u25CF Active', 256, 540);

    return canvas;
  }

  _animate() {
    this.animationId = requestAnimationFrame(() => this._animate());
    const time = Date.now() * 0.001;

    if (this.platform) {
      this.platform.rotation.y = time * 0.1;
    }
    if (this.ring) {
      this.ring.rotation.z = -time * 0.15;
    }

    this.players.forEach((player, index) => {
      if (player.userData.isLocal) return;
      player.position.y = 2.5 + Math.sin(time * 0.5 + index) * 0.05;
      player.lookAt(this.camera.position);
    });

    this.wordSpheres.forEach((sphere) => {
      if (sphere.userData.label) sphere.userData.label.lookAt(this.camera.position);
    });

    this._layoutSpheres();
    this._updateConnectionLines();
    this.renderer.render(this.scene, this.camera);
  }

  _layoutSpheres() {
    const CENTER = new THREE.Vector3(0, 0.8, 0);
    const MIN_SEP = 1.0;
    const CONNECTED_IDEAL = 1.3; // ideal distance for connected spheres
    const t = Date.now() * 0.001;
    const count = this.wordSpheres.length;

    // Build adjacency for connected pairs
    const connected = new Set();
    this.sphereConnections.forEach(c => {
      connected.add(`${c.idxA}-${c.idxB}`);
      connected.add(`${c.idxB}-${c.idxA}`);
    });

    // As spheres accumulate, shrink orbit to cluster tighter
    const clusterRadius = count <= 3
      ? 2.0
      : Math.max(0.8, 2.0 - (count - 3) * 0.15);

    this.wordSpheres.forEach((sphere, i) => {
      const ud = sphere.userData;

      // 1) Gentle pull toward center (keeps cluster centered)
      const toCenter = CENTER.clone().sub(sphere.position);
      ud.velocity.add(toCenter.multiplyScalar(0.004));

      // 2) Connected spheres attract to ideal distance
      this.sphereConnections.forEach(c => {
        let otherIdx = -1;
        if (c.idxA === i) otherIdx = c.idxB;
        else if (c.idxB === i) otherIdx = c.idxA;
        if (otherIdx < 0) return;

        const other = this.wordSpheres[otherIdx];
        if (!other) return;
        const diff = other.position.clone().sub(sphere.position);
        const dist = diff.length();
        if (dist > 0.01) {
          const force = (dist - CONNECTED_IDEAL) * 0.008;
          ud.velocity.add(diff.normalize().multiplyScalar(force));
        }
      });

      // 3) Repulsion from ALL other spheres (prevents overlap)
      this.wordSpheres.forEach((other, j) => {
        if (i === j) return;
        const diff = sphere.position.clone().sub(other.position);
        const dist = diff.length();
        if (dist < MIN_SEP && dist > 0.01) {
          const push = (MIN_SEP - dist) / MIN_SEP * 0.04;
          ud.velocity.add(diff.normalize().multiplyScalar(push));
        }
        // Glow proximity
        if (dist < 2.0) {
          const f = 1 - dist / 2.0;
          ud.glow.material.opacity = Math.min(0.6, 0.3 + f * 0.3);
        }
      });

      // 4) Keep within cluster radius (soft boundary)
      const fromCenter = sphere.position.clone().sub(CENTER);
      fromCenter.y = 0; // only XZ
      const distFromCenter = fromCenter.length();
      if (distFromCenter > clusterRadius) {
        const pullBack = (distFromCenter - clusterRadius) * 0.01;
        ud.velocity.add(fromCenter.normalize().multiplyScalar(-pullBack));
      }

      // 5) Vertical constraint
      const yDiff = CENTER.y - sphere.position.y;
      ud.velocity.y += yDiff * 0.005;

      // 6) Gentle float
      ud.velocity.y += Math.sin(t * 0.4 + ud.floatOffset) * 0.0003;

      // 7) Apply velocity with damping
      sphere.position.add(ud.velocity);
      ud.velocity.multiplyScalar(0.90);

      // 8) Rotation
      sphere.rotation.x = Math.sin(t * 0.5 + i) * 0.15;
      sphere.rotation.y = t * 0.25 + i;
    });
  }

  _updateConnectionLines() {
    this.sphereConnections.forEach(c => {
      const sA = this.wordSpheres[c.idxA];
      const sB = this.wordSpheres[c.idxB];
      if (!sA || !sB) return;

      const positions = c.geo.attributes.position;
      positions.setXYZ(0, sA.position.x, sA.position.y, sA.position.z);
      positions.setXYZ(1, sB.position.x, sB.position.y, sB.position.z);
      positions.needsUpdate = true;
    });
  }

  _onResize() {
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  }

  _onMouseMove(event) {
    if (!this.isSelectingPlayer) return;

    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);

    const objects = this._getSelectableObjects();
    const intersects = this.raycaster.intersectObjects(objects, false);

    if (this.hoveredPlayer &&
      (!intersects.length || !this._isParentOf(this.hoveredPlayer, intersects[0].object))) {
      this._resetHighlight(this.hoveredPlayer);
      this.hoveredPlayer = null;
      document.body.style.cursor = 'default';
    }

    if (intersects.length > 0) {
      const group = this._findPlayerGroup(intersects[0].object);
      if (group && group !== this.hoveredPlayer) {
        if (this.hoveredPlayer) this._resetHighlight(this.hoveredPlayer);
        this.hoveredPlayer = group;
        this._highlight(group);
        document.body.style.cursor = 'pointer';
      }
    }
  }

  _onClick(event) {
    if (!this.isSelectingPlayer) return;

    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);

    const objects = this._getSelectableObjects();
    const intersects = this.raycaster.intersectObjects(objects, false);

    if (intersects.length > 0) {
      const group = this._findPlayerGroup(intersects[0].object);
      if (group && group.userData.playerData && this.onPlayerSelected) {
        this.onPlayerSelected(group.userData.playerData.id);
      }
    }
  }

  _getSelectableObjects() {
    const objs = [];
    this.players.forEach((p, i) => {
      if (!p.userData.isLocal && i !== this.currentTurnIndex) {
        p.traverse((child) => { if (child.isMesh) objs.push(child); });
      }
    });
    return objs;
  }

  _findPlayerGroup(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData.playerData) return cur;
      cur = cur.parent;
    }
    return null;
  }

  _isParentOf(parent, child) {
    let cur = child;
    while (cur) {
      if (cur === parent) return true;
      cur = cur.parent;
    }
    return false;
  }

  _highlight(group) {
    if (group.userData.border) {
      group.userData.border.material.opacity = 0.8;
      group.scale.set(1.1, 1.1, 1.1);
    }
  }

  _resetHighlight(group) {
    if (group.userData.border) {
      group.userData.border.material.opacity = 0.3;
      group.scale.set(1, 1, 1);
    }
  }
}
