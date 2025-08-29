document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("globe-wireframe");
  if (!container) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
  camera.position.z = 3;

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(0x000000, 0);
  // Enable depth testing for proper occlusion
  renderer.sortObjects = true;
  // Set render order to ensure markers render after globe
  renderer.setRenderOrder = true;
  container.appendChild(renderer.domElement);

  // Create a parent group for the globe's orientation
  const globeGroup = new THREE.Group();
  scene.add(globeGroup);

  // Create a child group for the actual rotation
  const rotationGroup = new THREE.Group();
  globeGroup.add(rotationGroup);

  // // Apply the tilt to the parent group (this sets the axis of rotation)
  globeGroup.rotation.set(Math.PI / 32, -Math.PI / 2.5, -Math.PI / 4);

  // CHANGED: Increased sphere radius from 1 to 1.42
  const sphereGeo = new THREE.SphereGeometry(1.42, 24, 24);

  // Create smooth latitude and longitude lines manually
  const wireframeGroup = new THREE.Group();
  const wireMat = new THREE.LineBasicMaterial({ color: 0xaab0b7 });
  
  // Create longitude lines (vertical lines)
  const longitudeSegments = 24; // Same as sphere geometry
  for (let i = 0; i < longitudeSegments; i++) {
    const longitude = (i / longitudeSegments) * Math.PI * 2;
    const points = [];
    
    // Create points along each longitude line
    for (let j = 0; j <= 24; j++) { // Same as sphere geometry latitude segments
      const latitude = (j / 24) * Math.PI;
      // CHANGED: Scale wireframe points by 1.42
      const x = 1.42 * Math.sin(latitude) * Math.cos(longitude);
      const y = 1.42 * Math.cos(latitude);
      const z = 1.42 * Math.sin(latitude) * Math.sin(longitude);
      points.push(new THREE.Vector3(x, y, z));
    }
    
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(lineGeometry, wireMat);
    wireframeGroup.add(line);
  }
  
  // Create latitude lines (horizontal lines)
  const latitudeSegments = 24; // Same as sphere geometry
  for (let i = 0; i <= latitudeSegments; i++) {
    const latitude = (i / latitudeSegments) * Math.PI;
    const points = [];
    
    // Create points along each latitude line
    for (let j = 0; j <= 48; j++) { // Higher resolution for smoother circles
      const longitude = (j / 48) * Math.PI * 2;
      // CHANGED: Scale wireframe points by 1.42
      const x = 1.42 * Math.sin(latitude) * Math.cos(longitude);
      const y = 1.42 * Math.cos(latitude);
      const z = 1.42 * Math.sin(latitude) * Math.sin(longitude);
      points.push(new THREE.Vector3(x, y, z));
    }
    
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(lineGeometry, wireMat);
    wireframeGroup.add(line);
  }
  
  rotationGroup.add(wireframeGroup);

  // Earth fill
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xeee7e2 });
  const fillMesh = new THREE.Mesh(sphereGeo.clone(), fillMat);
  rotationGroup.add(fillMesh);

  // Transparent map overlay
  const loader = new THREE.TextureLoader();
  loader.load(`${globeData.themeUrl}/assets/worldmap.png`, (mapTex) => {
    const globeMat = new THREE.MeshBasicMaterial({
      map: mapTex,
      transparent: true,
      alphaMap: mapTex,
      color: 0xaab0b7,
      depthWrite: false,
    });
    const globeMesh = new THREE.Mesh(sphereGeo.clone(), globeMat);
    rotationGroup.add(globeMesh);
  });

  // Store location markers for visibility control
  const locationMarkers = [];

  fetch(`${globeData.themeUrl}/assets/locations.json`)
    .then((res) => res.json())
    .then((locations) => {
      const texLoader = new THREE.TextureLoader();
      texLoader.load(`${globeData.themeUrl}/assets/logo.svg`, (logoTexture) => {
        locations.forEach((loc) => {
          // Create combined marker canvas (logo + text in one element)
          const markerCanvas = createMarkerCanvas(logoTexture.image, loc.title);
          const markerTexture = new THREE.CanvasTexture(markerCanvas);
          markerTexture.needsUpdate = true;
          
          const markerMaterial = new THREE.SpriteMaterial({ 
            map: markerTexture,
            transparent: true,
            alphaTest: 0.1,
            // FIXED: Disable depth testing so markers always render on top
            depthTest: false,
            depthWrite: false
          });
          
          const markerSprite = new THREE.Sprite(markerMaterial);
          
          // FIXED: Set high render order to ensure markers render on top
          markerSprite.renderOrder = 1000;
          
          // Scale the marker based on canvas dimensions
          const aspectRatio = markerCanvas.width / markerCanvas.height;
          markerSprite.scale.set(0.1 * aspectRatio, 0.1, 1);
          
          // Position the marker at the coordinate
          const position = latLngToVector3(loc.lat, loc.lng);
          markerSprite.position.copy(position);
          
          // Store reference for visibility control
          locationMarkers.push({
            sprite: markerSprite,
            position: position.clone(),
            lat: loc.lat,
            lng: loc.lng
          });
          
          // Add to rotation group instead of globeGroup
          rotationGroup.add(markerSprite);
        });
      });
    });

  // Function to create combined marker canvas (logo + text in rounded container)
  function createMarkerCanvas(logoImg, countryName) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Set high resolution for crisp text
    const scale = 6; // Higher scale for better quality
    const fontSize = 4 * scale;
    const logoSize = 8 * scale;
    const padding = 4 * scale;
    const borderRadius = 6 * scale;
    
    // Set font properties
    ctx.font = `bold ${fontSize}px Arial, sans-serif`;
    
    // Measure text dimensions
    const textMetrics = ctx.measureText(countryName);
    const textWidth = textMetrics.width;
    const textHeight = fontSize;
    
    // Calculate canvas dimensions
    const canvasWidth = logoSize + textWidth + padding * 2; // logo + gap + text + minimal padding
    const canvasHeight = Math.max(logoSize, textHeight) + padding * 0.5;
    
    // Set canvas size
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    
    // Re-set font after canvas resize (canvas resize resets context)
    ctx.font = `500 ${fontSize}px 'Space Grotesk', Arial, sans-serif`;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    
    // Draw rounded rectangle background
    ctx.fillStyle = '#02090c'; // Dark background like in your image
    drawRoundedRect(ctx, 0, 0, canvasWidth, canvasHeight, borderRadius);
    ctx.fill();
    
    // Draw logo
    if (logoImg) {
      const logoX = scale;
      const logoY = (canvasHeight - logoSize) / 2;
      
      // Create circular clipping path for logo
      ctx.save();
      ctx.beginPath();
      ctx.arc(logoX + logoSize/2, logoY + logoSize/2, logoSize/2, 0, Math.PI * 2);
      ctx.clip();
      
      // Draw logo (assuming it's white/light, make it visible on dark background)
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
      ctx.restore();
    }
    
    // Draw country name
    ctx.fillStyle = '#ffffff'; // White text
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textX = padding + logoSize;
    const textY = canvasHeight / 2;
    ctx.fillText(countryName, textX, textY);
    
    return canvas;
  }

  // Helper function to draw rounded rectangle
  function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  // CHANGED: Updated default radius from 1.05 to 1.491 (1.05 * 1.42)
  function latLngToVector3(lat, lng, radius = 1.491) {
    const phi = ((90 - lat) * Math.PI) / 180;
    const theta = ((lng + 180) * Math.PI) / 180;
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  // Updated visibility calculation for new hierarchy
  function updateLocationVisibility() {
    const cameraDirection = new THREE.Vector3(0, 0, -1);
    cameraDirection.applyQuaternion(camera.quaternion);
    
    locationMarkers.forEach((marker) => {
      // Get the marker's position relative to globe center
      const markerPosition = marker.position.clone();
      
      // Apply both the rotation group and globe group transformations
      markerPosition.applyEuler(rotationGroup.rotation);
      markerPosition.applyEuler(globeGroup.rotation);
      
      // Calculate dot product to determine which side of globe the marker is on
      const dot = markerPosition.normalize().dot(cameraDirection.clone().negate());
      
      // Simple binary visibility: show only if on front hemisphere
      const isVisible = dot > 0; // Clear threshold: front = visible, back = hidden
      marker.sprite.visible = isVisible;
      
      // When visible, show at full opacity (no fading)
      if (isVisible) {
        marker.sprite.material.opacity = 1.0;
      }
    });
  }

  // Scroll-controlled rotation around tilted axis
  gsap.registerPlugin(ScrollTrigger);
  const rot = { y: 0 };
  gsap.to(rot, {
    y: -Math.PI * 2,
    ease: "none",
    scrollTrigger: {
      trigger: "#globe-wireframe",
      start: "top top",
      // end: "bottom+=2000 top",
      end: "+=1000",
      scrub: 1,
      pin: true,
      anticipatePin: 1
    },
    onUpdate: () => {
      // Rotate around the globe's own axis (which is now the Y-axis of rotationGroup)
      rotationGroup.rotation.y = rot.y;
      updateLocationVisibility();
    },
  });

  window.addEventListener("resize", () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  const animate = () => {
    requestAnimationFrame(animate);
    updateLocationVisibility();
    renderer.render(scene, camera);
  };
  animate();
});