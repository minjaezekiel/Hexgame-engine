import * as THREE from "three";
import * as CANNON from "cannon-es";
//const THREE = require('three');
//const CANNON = require('cannon-es')
// hex-game-engine.js - Complete Game Engine Implementation

// Core Engine with Visual Builder Support
class HexGameEngine {
    constructor(canvasId, options = {}) {
        try {
            this.canvas = document.getElementById(canvasId);
            if (!this.canvas) {
                throw new Error(`Canvas element with ID '${canvasId}' not found`);
            }
            
            // Engine metadata
            this.version = '1.0.0';
            this.name = options.name || 'HexGame';
            
            // Initialize Three.js
            this.scene = new THREE.Scene();
            this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
            this.renderer = new THREE.WebGLRenderer({ 
                canvas: this.canvas, 
                antialias: true,
                alpha: options.transparent || false,
                powerPreference: 'high-performance'
            });
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.outputEncoding = THREE.sRGBEncoding;
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.0;
            
            // Enhanced Entity Component System
            this.entityManager = new EntityManager(this);
            this.componentRegistry = new ComponentRegistry();
            this.systemManager = new SystemManager();
            
            // Game Loop
            this.gameLoop = new GameLoop(this);
            
            // Enhanced Input System
            this.inputManager = new InputManager();
            
            // Enhanced Asset Management
            this.assetManager = new AssetManager();
            
            // Physics Engine (optional)
            this.physicsWorld = null;
            if (options.enablePhysics !== false) {
                this.initPhysics();
            }
            
            // Audio System
            this.audioSystem = new AudioSystem();
            
            // Game State
            this.isRunning = false;
            this.isPaused = false;
            this.currentScene = null;
            this.globalTime = 0;
            this.deltaTime = 0;
            this.timeScale = 1.0;
            
            // Performance monitoring
            this.performanceStats = {
                fps: 0,
                frameTime: 0,
                entitiesCount: 0,
                drawCalls: 0,
                memoryUsage: 0,
                physicsTime: 0
            };
            
            // Event system
            this.eventSystem = new EventSystem();
            
            // Visual Builder
            this.builder = null;
            this.isBuilderMode = false;
            
            // Global settings
            this.settings = {
                maxFPS: options.maxFPS || 60,
                enableDebugMode: options.debug || false,
                physicsSubsteps: 3,
                enableShadows: true,
                enableAntialiasing: true,
                enablePostProcessing: false,
                defaultLighting: true
            };
            
            // Global variables
            this.globals = {
                time: 0,
                deltaTime: 0,
                moveSpeed: options.moveSpeed || 16,
                debug: this.settings.enableDebugMode,
                gravity: options.gravity || new THREE.Vector3(0, -9.81, 0)
            };
            
            // Resource pools
            this.resourcePools = new Map();
            
            // Initialize defaults
            this.setupDefaultLighting();
            this.setupDefaultCamera();
            this.setupDefaultScene();
            
            // Register core components
            this.registerCoreComponents();
            
            // Setup window resize handler
            window.addEventListener('resize', this.onWindowResize.bind(this), false);
            
            // Setup error handling
            this.setupErrorHandling();
            
            console.log(`HexGameEngine ${this.version} initialized successfully`);
            
        } catch (error) {
            console.error("Failed to initialize HexGameEngine:", error);
            this.handleCriticalError(error);
            throw error;
        }
    }
    
    initPhysics() {
        try {
            // Initialize Cannon.js physics
            this.physicsWorld = new CANNON.World();
            this.physicsWorld.gravity.set(
                this.globals.gravity.x,
                this.globals.gravity.y,
                this.globals.gravity.z
            );
            this.physicsWorld.broadphase = new CANNON.NaiveBroadphase();
            this.physicsWorld.solver.iterations = 10;
            this.physicsWorld.defaultContactMaterial = new CANNON.ContactMaterial(
                new CANNON.Material({ friction: 0.3, restitution: 0.3 }),
                new CANNON.Material({ friction: 0.3, restitution: 0.3 }),
                { friction: 0.3, restitution: 0.3 }
            );
            
            console.log("Physics system initialized");
        } catch (error) {
            console.warn("Physics initialization failed:", error);
        }
    }
    
    setupDefaultLighting() {
        if (!this.settings.defaultLighting) return;
        
        // Ambient light
        const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
        ambientLight.name = 'DefaultAmbientLight';
        this.scene.add(ambientLight);
        
        // Directional light (sun)
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.name = 'DefaultDirectionalLight';
        directionalLight.position.set(10, 10, 5);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 50;
        this.scene.add(directionalLight);
        
        // Hemisphere light for more natural outdoor lighting
        const hemisphereLight = new THREE.HemisphereLight(0x87CEEB, 0x006400, 0.3);
        hemisphereLight.name = 'DefaultHemisphereLight';
        this.scene.add(hemisphereLight);
    }
    
    setupDefaultCamera() {
        this.camera.name = 'MainCamera';
        this.camera.position.set(0, 5, 10);
        this.camera.lookAt(0, 0, 0);
        this.camera.userData.type = 'camera';
    }
    
    setupDefaultScene() {
        // Add a ground plane for reference
        const groundGeometry = new THREE.PlaneGeometry(50, 50);
        const groundMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x808080, 
            roughness: 0.8,
            metalness: 0.2 
        });
        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.name = 'DefaultGround';
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);
        
        // Add a skybox
        this.createSkybox();
    }
    
    createSkybox() {
        const skyboxGeometry = new THREE.BoxGeometry(1000, 1000, 1000);
        const skyboxMaterials = [
            new THREE.MeshBasicMaterial({ color: 0x87CEEB, side: THREE.BackSide }),
            new THREE.MeshBasicMaterial({ color: 0x87CEEB, side: THREE.BackSide }),
            new THREE.MeshBasicMaterial({ color: 0xFFFFFF, side: THREE.BackSide }),
            new THREE.MeshBasicMaterial({ color: 0x808080, side: THREE.BackSide }),
            new THREE.MeshBasicMaterial({ color: 0x87CEEB, side: THREE.BackSide }),
            new THREE.MeshBasicMaterial({ color: 0x87CEEB, side: THREE.BackSide })
        ];
        
        const skybox = new THREE.Mesh(skyboxGeometry, skyboxMaterials);
        skybox.name = 'Skybox';
        this.scene.add(skybox);
    }
    
    registerCoreComponents() {
        // Register built-in components
        this.componentRegistry.register('TransformComponent', TransformComponent);
        this.componentRegistry.register('RenderComponent', RenderComponent);
        this.componentRegistry.register('MovementComponent', MovementComponent);
        this.componentRegistry.register('PhysicsComponent', PhysicsComponent);
        this.componentRegistry.register('ColliderComponent', ColliderComponent);
        this.componentRegistry.register('CameraComponent', CameraComponent);
        this.componentRegistry.register('LightComponent', LightComponent);
        this.componentRegistry.register('ScriptComponent', ScriptComponent);
        this.componentRegistry.register('AudioComponent', AudioComponent);
        this.componentRegistry.register('ParticleComponent', ParticleComponent);
        
        console.log("Core components registered");
    }
    
    setupErrorHandling() {
        window.addEventListener('error', (event) => {
            this.handleError(event.error || event.message);
        });
        
        window.addEventListener('unhandledrejection', (event) => {
            this.handleError(event.reason);
        });
    }
    
    handleError(error) {
        console.error('HexGameEngine Error:', error);
        this.eventSystem.emit('engineError', { error, timestamp: Date.now() });
        
        // Show error to user in debug mode
        if (this.settings.enableDebugMode) {
            this.showErrorOverlay(error);
        }
    }
    
    handleCriticalError(error) {
        console.error('HexGameEngine Critical Error:', error);
        this.showErrorOverlay(error);
        
        // Try to save any unsaved work
        try {
            this.autoSave();
        } catch (e) {
            console.error('Auto-save failed:', e);
        }
    }
    
    showErrorOverlay(error) {
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.8);
            color: white;
            font-family: monospace;
            padding: 20px;
            z-index: 10000;
            overflow-y: auto;
        `;
        
        overlay.innerHTML = `
            <h2 style="color: #ff4444;">HexGameEngine Error</h2>
            <pre style="background: #222; padding: 10px; border-radius: 5px; overflow: auto;">
                ${error.stack || error.message || error}
            </pre>
            <button onclick="this.parentElement.remove()" 
                    style="margin-top: 20px; padding: 10px 20px; background: #4444ff; color: white; border: none; border-radius: 5px; cursor: pointer;">
                Close
            </button>
        `;
        
        document.body.appendChild(overlay);
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        
        this.eventSystem.emit('windowResized', {
            width: window.innerWidth,
            height: window.innerHeight
        });
    }
    
    async initialize() {
        try {
            console.log("Initializing HexGameEngine...");
            
            // Show loading screen
            this.showLoadingScreen();
            
            // Initialize subsystems
            const initPromises = [
                this.entityManager.initialize(),
                this.systemManager.initialize(),
                this.inputManager.initialize(),
                this.assetManager.initialize(),
                this.audioSystem.initialize()
            ];
            
            await Promise.all(initPromises);
            
            // Setup default systems
            this.setupDefaultSystems();
            
            // Initialize visual builder
            this.builder = new VisualBuilder(this);
            
            // Hide loading screen
            setTimeout(() => this.hideLoadingScreen(), 500);
            
            console.log("HexGameEngine initialized successfully");
            this.eventSystem.emit('engineInitialized', { engine: this });
            
        } catch (error) {
            console.error("HexGameEngine initialization failed:", error);
            this.handleCriticalError(error);
            throw error;
        }
    }
    
    setupDefaultSystems() {
        // Add essential systems
        const renderSystem = new RenderSystem(this);
        const movementSystem = new MovementSystem(this);
        const physicsSystem = new PhysicsSystem(this);
        const animationSystem = new AnimationSystem(this);
        const cameraSystem = new CameraSystem(this);
        
        this.systemManager.addSystem(renderSystem);
        this.systemManager.addSystem(movementSystem);
        this.systemManager.addSystem(physicsSystem);
        this.systemManager.addSystem(animationSystem);
        this.systemManager.addSystem(cameraSystem);
        
        console.log("Default systems setup complete");
    }
    
    start() {
        try {
            if (!this.isRunning) {
                this.isRunning = true;
                this.gameLoop.start();
                console.log("Engine started");
                this.eventSystem.emit('engineStarted', { engine: this });
            }
        } catch (error) {
            console.error("Failed to start engine:", error);
            throw error;
        }
    }
    
    stop() {
        try {
            if (this.isRunning) {
                this.isRunning = false;
                this.gameLoop.stop();
                console.log("Engine stopped");
                this.eventSystem.emit('engineStopped', { engine: this });
            }
        } catch (error) {
            console.error("Failed to stop engine:", error);
            throw error;
        }
    }
    
    pause() {
        this.isPaused = true;
        this.timeScale = 0;
        this.eventSystem.emit('enginePaused');
    }
    
    resume() {
        this.isPaused = false;
        this.timeScale = 1.0;
        this.eventSystem.emit('engineResumed');
    }
    
    update(deltaTime) {
        if (this.isPaused) return;
        
        try {
            // Cap deltaTime to prevent spiral of death
            const clampedDeltaTime = Math.min(deltaTime, 1.0 / 10.0);
            const scaledDeltaTime = clampedDeltaTime * this.timeScale;
            
            // Update global time
            this.globals.time += scaledDeltaTime;
            this.globals.deltaTime = scaledDeltaTime;
            this.deltaTime = scaledDeltaTime;
            this.globalTime += scaledDeltaTime;
            
            // Update performance stats
            this.performanceStats.frameTime = scaledDeltaTime;
            this.performanceStats.entitiesCount = this.entityManager.getEntityCount();
            
            // Update subsystems
            this.inputManager.update();
            this.audioSystem.update(scaledDeltaTime);
            
            // Update all systems
            this.systemManager.update(scaledDeltaTime);
            
            // Update physics if enabled
            if (this.physicsWorld) {
                const physicsStart = performance.now();
                this.physicsWorld.step(scaledDeltaTime);
                this.performanceStats.physicsTime = performance.now() - physicsStart;
            }
            
            // Update performance monitoring
            this.updatePerformanceStats();
            
        } catch (error) {
            console.error("Engine update error:", error);
            this.handleError(error);
        }
    }
    
    updatePerformanceStats() {
        // Calculate FPS
        this.performanceStats.fps = Math.round(1 / this.deltaTime);
        
        // Get draw calls from renderer info
        this.performanceStats.drawCalls = this.renderer.info.render.calls;
        
        // Estimate memory usage
        if (performance.memory) {
            this.performanceStats.memoryUsage = performance.memory.usedJSHeapSize / 1024 / 1024; // MB
        }
    }
    
    render() {
        try {
            this.renderer.render(this.scene, this.camera);
            
            // Render debug information if enabled
            if (this.settings.enableDebugMode) {
                this.renderDebugInfo();
            }
        } catch (error) {
            console.error("Engine render error:", error);
            this.handleError(error);
        }
    }
    
    renderDebugInfo() {
        // This would be implemented with a proper debug renderer
        // For now, just log performance stats periodically
        if (Math.floor(this.globalTime * 10) % 10 === 0) {
            console.log(`FPS: ${this.performanceStats.fps}, Entities: ${this.performanceStats.entitiesCount}`);
        }
    }
    
    // Entity management
    createEntity(name, template = null) {
        return this.entityManager.createEntity(name, template);
    }
    
    addEntity(entity) {
        const addedEntity = this.entityManager.addEntity(entity);
        this.scene.add(entity.transform);
        return addedEntity;
    }
    
    removeEntity(entity) {
        this.entityManager.removeEntity(entity);
        this.scene.remove(entity.transform);
    }
    
    findEntity(name) {
        return this.entityManager.findEntity(name);
    }
    
    findEntitiesByTag(tag) {
        return this.entityManager.findEntitiesByTag(tag);
    }
    
    // Component management
    addComponent(entity, componentType, ...args) {
        return this.componentRegistry.addComponent(entity, componentType, ...args);
    }
    
    removeComponent(entity, component) {
        this.componentRegistry.removeComponent(entity, component);
    }
    
    getComponent(entity, componentType) {
        return this.componentRegistry.getComponent(entity, componentType);
    }
    
    // System management
    addSystem(system) {
        this.systemManager.addSystem(system);
    }
    
    removeSystem(system) {
        this.systemManager.removeSystem(system);
    }
    
    // Asset loading with progress tracking
    async loadAssets(assetList) {
        this.showLoadingScreen();
        
        try {
            const results = await this.assetManager.loadAssets(assetList, (progress) => {
                this.updateLoadingProgress(progress);
            });
            
            this.eventSystem.emit('assetsLoaded', { assets: results });
            return results;
        } catch (error) {
            console.error("Asset loading failed:", error);
            throw error;
        } finally {
            setTimeout(() => this.hideLoadingScreen(), 500);
        }
    }
    
    loadModel(url) {
        return this.assetManager.loadModel(url);
    }
    
    loadTexture(url) {
        return this.assetManager.loadTexture(url);
    }
    
    loadAudio(url) {
        return this.assetManager.loadAudio(url);
    }
    
    // Scene management
    async loadScene(sceneData) {
        try {
            console.log("Loading scene...");
            
            // Clear current scene
            this.clearScene();
            
            // Load scene assets
            if (sceneData.assets) {
                await this.loadAssets(sceneData.assets);
            }
            
            // Create entities
            if (sceneData.entities) {
                for (const entityData of sceneData.entities) {
                    await this.createEntityFromData(entityData);
                }
            }
            
            // Setup scene properties
            if (sceneData.settings) {
                Object.assign(this.settings, sceneData.settings);
            }
            
            this.currentScene = sceneData;
            this.eventSystem.emit('sceneLoaded', { scene: sceneData });
            
            console.log("Scene loaded successfully");
            
        } catch (error) {
            console.error("Failed to load scene:", error);
            throw error;
        }
    }
    
    clearScene() {
        // Remove all entities
        const entities = this.entityManager.getAllEntities();
        entities.forEach(entity => this.removeEntity(entity));
        
        // Clear scene objects except lights and camera
        const objectsToRemove = [];
        this.scene.traverse(object => {
            if (object !== this.camera && object.userData.type !== 'light') {
                objectsToRemove.push(object);
            }
        });
        
        objectsToRemove.forEach(object => this.scene.remove(object));
        
        this.currentScene = null;
        this.eventSystem.emit('sceneCleared');
    }
    
    async createEntityFromData(entityData) {
        try {
            const entity = this.createEntity(entityData.name);
            
            // Set transform
            if (entityData.transform) {
                entity.transform.position.set(
                    entityData.transform.position?.x || 0,
                    entityData.transform.position?.y || 0,
                    entityData.transform.position?.z || 0
                );
                entity.transform.rotation.set(
                    entityData.transform.rotation?.x || 0,
                    entityData.transform.rotation?.y || 0,
                    entityData.transform.rotation?.z || 0
                );
                entity.transform.scale.set(
                    entityData.transform.scale?.x || 1,
                    entityData.transform.scale?.y || 1,
                    entityData.transform.scale?.z || 1
                );
            }
            
            // Add components
            if (entityData.components) {
                for (const compData of entityData.components) {
                    const componentClass = this.componentRegistry.getComponentClass(compData.type);
                    if (componentClass) {
                        const component = entity.addComponent(componentClass, compData.properties || {});
                        
                        // Initialize component with data
                        if (component.initWithData) {
                            component.initWithData(compData.data || {});
                        }
                    }
                }
            }
            
            // Add tags
            if (entityData.tags) {
                entity.tags.push(...entityData.tags);
            }
            
            this.addEntity(entity);
            return entity;
            
        } catch (error) {
            console.error("Failed to create entity from data:", error);
            throw error;
        }
    }
    
    // Visual Builder Interface
    enableBuilderMode() {
        this.isBuilderMode = true;
        this.pause();
        this.builder.show();
        this.eventSystem.emit('builderEnabled');
    }
    
    disableBuilderMode() {
        this.isBuilderMode = false;
        this.resume();
        this.builder.hide();
        this.eventSystem.emit('builderDisabled');
    }
    
    // Save/Load functionality
    saveGame(filename = 'game_save.json') {
        try {
            const gameData = this.serialize();
            const blob = new Blob([JSON.stringify(gameData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            this.eventSystem.emit('gameSaved', { filename });
            return true;
        } catch (error) {
            console.error("Failed to save game:", error);
            return false;
        }
    }
    
    async loadGame(file) {
        try {
            const text = await file.text();
            const gameData = JSON.parse(text);
            await this.deserialize(gameData);
            
            this.eventSystem.emit('gameLoaded', { filename: file.name });
            return true;
        } catch (error) {
            console.error("Failed to load game:", error);
            throw error;
        }
    }
    
    autoSave() {
        const autoSaveData = this.serialize();
        localStorage.setItem('hexgame_autosave', JSON.stringify(autoSaveData));
        this.eventSystem.emit('autoSaveComplete');
    }
    
    autoLoad() {
        try {
            const savedData = localStorage.getItem('hexgame_autosave');
            if (savedData) {
                const gameData = JSON.parse(savedData);
                this.deserialize(gameData);
                this.eventSystem.emit('autoLoadComplete');
                return true;
            }
        } catch (error) {
            console.error("Auto-load failed:", error);
        }
        return false;
    }
    
    serialize() {
        return {
            version: this.version,
            entities: this.entityManager.serialize(),
            scene: this.currentScene,
            settings: this.settings,
            globals: this.globals,
            timestamp: Date.now()
        };
    }
    
    async deserialize(data) {
        try {
            // Clear current state
            this.clearScene();
            
            // Apply settings
            if (data.settings) {
                Object.assign(this.settings, data.settings);
            }
            
            // Apply globals
            if (data.globals) {
                Object.assign(this.globals, data.globals);
            }
            
            // Load entities
            if (data.entities) {
                await this.entityManager.deserialize(data.entities);
            }
            
            // Load scene
            if (data.scene) {
                this.currentScene = data.scene;
            }
            
            this.eventSystem.emit('gameDeserialized', { data });
            
        } catch (error) {
            console.error("Failed to deserialize game data:", error);
            throw error;
        }
    }
    
    // Loading screen
    showLoadingScreen() {
        let loadingElement = document.getElementById('hexgame-loading');
        if (!loadingElement) {
            loadingElement = document.createElement('div');
            loadingElement.id = 'hexgame-loading';
            loadingElement.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                color: white;
                font-family: Arial, sans-serif;
                z-index: 9999;
            `;
            
            loadingElement.innerHTML = `
                <div style="text-align: center;">
                    <h1 style="font-size: 3em; margin-bottom: 20px;">HexGameEngine</h1>
                    <div style="width: 300px; height: 4px; background: rgba(255,255,255,0.2); border-radius: 2px; overflow: hidden;">
                        <div id="hexgame-progress" style="width: 0%; height: 100%; background: white; transition: width 0.3s ease;"></div>
                    </div>
                    <p id="hexgame-loading-text" style="margin-top: 20px;">Initializing...</p>
                </div>
            `;
            
            document.body.appendChild(loadingElement);
        } else {
            loadingElement.style.display = 'flex';
        }
    }
    
    hideLoadingScreen() {
        const loadingElement = document.getElementById('hexgame-loading');
        if (loadingElement) {
            loadingElement.style.display = 'none';
        }
    }
    
    updateLoadingProgress(progress) {
        const progressBar = document.getElementById('hexgame-progress');
        const loadingText = document.getElementById('hexgame-loading-text');
        
        if (progressBar) {
            progressBar.style.width = `${progress.percentage}%`;
        }
        
        if (loadingText && progress.message) {
            loadingText.textContent = progress.message;
        }
    }
    
    // Event system interface
    on(event, callback) {
        return this.eventSystem.on(event, callback);
    }
    
    off(event, callback) {
        this.eventSystem.off(event, callback);
    }
    
    emit(event, data) {
        this.eventSystem.emit(event, data);
    }
    
    // Utility methods
    raycast(origin, direction, distance = 1000) {
        const raycaster = new THREE.Raycaster(
            new THREE.Vector3(origin.x, origin.y, origin.z),
            new THREE.Vector3(direction.x, direction.y, direction.z).normalize(),
            0,
            distance
        );
        
        const intersects = raycaster.intersectObjects(this.scene.children, true);
        return intersects.map(intersect => ({
            object: intersect.object,
            point: intersect.point,
            distance: intersect.distance,
            entity: intersect.object.userData.entity
        }));
    }
    
    spawnParticle(position, options = {}) {
        const particleSystem = new ParticleSystem(options);
        particleSystem.position.copy(position);
        this.scene.add(particleSystem);
        return particleSystem;
    }
    
    playSound(soundName, options = {}) {
        return this.audioSystem.play(soundName, options);
    }
    
    // Configuration methods
    setGraphicsQuality(quality) {
        const qualities = {
            low: { antialias: false, shadows: false, postProcessing: false },
            medium: { antialias: true, shadows: true, postProcessing: false },
            high: { antialias: true, shadows: true, postProcessing: true },
            ultra: { antialias: true, shadows: true, postProcessing: true, shadowMapSize: 4096 }
        };
        
        const config = qualities[quality] || qualities.medium;
        this.applyGraphicsSettings(config);
    }
    
    applyGraphicsSettings(settings) {
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = settings.shadows || false;
        this.renderer.antialias = settings.antialias || false;
        
        if (settings.shadowMapSize) {
            this.renderer.shadowMap.width = settings.shadowMapSize;
            this.renderer.shadowMap.height = settings.shadowMapSize;
        }
        
        this.settings.enablePostProcessing = settings.postProcessing || false;
    }
    
    // Cleanup
    dispose() {
        this.stop();
        
        // Dispose of Three.js resources
        this.scene.traverse(object => {
            if (object.geometry) object.geometry.dispose();
            if (object.material) {
                if (Array.isArray(object.material)) {
                    object.material.forEach(material => material.dispose());
                } else {
                    object.material.dispose();
                }
            }
            if (object.texture) object.texture.dispose();
        });
        
        // Dispose renderer
        this.renderer.dispose();
        
        // Remove event listeners
        window.removeEventListener('resize', this.onWindowResize);
        
        console.log("HexGameEngine disposed");
    }
}

// Enhanced Entity Component System
class Entity {
    constructor(name, engine) {
        this.id = 'entity_' + Math.random().toString(36).substr(2, 9);
        this.name = name || 'Unnamed Entity';
        this.engine = engine;
        this.components = new Map();
        this.tags = new Set();
        this.transform = new THREE.Object3D();
        this.transform.name = this.name;
        this.transform.userData.entity = this;
        this.isActive = true;
        this.isVisible = true;
        this.parent = null;
        this.children = new Set();
        
        // Add default transform component
        this.addComponent(TransformComponent);
    }
    
    addComponent(componentType, properties = {}) {
        if (this.components.has(componentType.name)) {
            console.warn(`Entity ${this.name} already has component ${componentType.name}`);
            return this.components.get(componentType.name);
        }
        
        const component = new componentType(this, properties);
        this.components.set(componentType.name, component);
        
        // Call component initialization
        if (component.init) {
            component.init();
        }
        
        return component;
    }
    
    removeComponent(componentType) {
        const component = this.components.get(componentType.name);
        if (component) {
            if (component.destroy) {
                component.destroy();
            }
            this.components.delete(componentType.name);
        }
    }
    
    getComponent(componentType) {
        return this.components.get(componentType.name);
    }
    
    hasComponent(componentType) {
        return this.components.has(componentType.name);
    }
    
    update(deltaTime) {
        if (!this.isActive) return;
        
        for (const [_, component] of this.components) {
            if (component.update) {
                component.update(deltaTime);
            }
        }
    }
    
    setActive(active) {
        this.isActive = active;
        this.transform.visible = active && this.isVisible;
    }
    
    setVisible(visible) {
        this.isVisible = visible;
        this.transform.visible = this.isActive && visible;
    }
    
    setParent(parent) {
        if (this.parent) {
            this.parent.children.delete(this);
        }
        
        this.parent = parent;
        if (parent) {
            parent.children.add(this);
            parent.transform.add(this.transform);
        } else {
            this.engine.scene.add(this.transform);
        }
    }
    
    addChild(child) {
        child.setParent(this);
    }
    
    removeChild(child) {
        if (child.parent === this) {
            child.setParent(null);
        }
    }
    
    destroy() {
        // Destroy all components
        for (const [_, component] of this.components) {
            if (component.destroy) {
                component.destroy();
            }
        }
        
        // Remove from parent
        if (this.parent) {
            this.parent.children.delete(this);
        }
        
        // Remove children
        for (const child of this.children) {
            child.destroy();
        }
        
        // Remove from scene
        if (this.transform.parent) {
            this.transform.parent.remove(this.transform);
        }
        
        this.components.clear();
        this.tags.clear();
        this.children.clear();
    }
    
    serialize() {
        const components = [];
        for (const [name, component] of this.components) {
            if (component.serialize) {
                components.push({
                    type: name,
                    data: component.serialize()
                });
            }
        }
        
        return {
            id: this.id,
            name: this.name,
            tags: Array.from(this.tags),
            transform: {
                position: {
                    x: this.transform.position.x,
                    y: this.transform.position.y,
                    z: this.transform.position.z
                },
                rotation: {
                    x: this.transform.rotation.x,
                    y: this.transform.rotation.y,
                    z: this.transform.rotation.z
                },
                scale: {
                    x: this.transform.scale.x,
                    y: this.transform.scale.y,
                    z: this.transform.scale.z
                }
            },
            components: components,
            isActive: this.isActive,
            isVisible: this.isVisible
        };
    }
    
    deserialize(data) {
        this.name = data.name;
        this.tags = new Set(data.tags || []);
        
        // Set transform
        if (data.transform) {
            this.transform.position.set(
                data.transform.position.x,
                data.transform.position.y,
                data.transform.position.z
            );
            this.transform.rotation.set(
                data.transform.rotation.x,
                data.transform.rotation.y,
                data.transform.rotation.z
            );
            this.transform.scale.set(
                data.transform.scale.x,
                data.transform.scale.y,
                data.transform.scale.z
            );
        }
        
        // Add components
        if (data.components) {
            for (const compData of data.components) {
                const componentClass = this.engine.componentRegistry.getComponentClass(compData.type);
                if (componentClass) {
                    const component = this.addComponent(componentClass);
                    if (component.deserialize) {
                        component.deserialize(compData.data);
                    }
                }
            }
        }
        
        this.isActive = data.isActive !== undefined ? data.isActive : true;
        this.isVisible = data.isVisible !== undefined ? data.isVisible : true;
    }
}

// Enhanced Component Registry
class ComponentRegistry {
    constructor() {
        this.components = new Map();
        this.defaultComponents = new Map();
    }
    
    register(name, componentClass) {
        this.components.set(name, componentClass);
        componentClass.name = name; // Set name property for easy access
    }
    
    getComponentClass(name) {
        return this.components.get(name);
    }
    
    addComponent(entity, componentType, ...args) {
        return entity.addComponent(componentType, ...args);
    }
    
    removeComponent(entity, component) {
        entity.removeComponent(component.constructor);
    }
    
    getComponent(entity, componentType) {
        return entity.getComponent(componentType);
    }
    
    createComponentFromData(entity, data) {
        const componentClass = this.getComponentClass(data.type);
        if (!componentClass) {
            throw new Error(`Unknown component type: ${data.type}`);
        }
        
        const component = new componentClass(entity, data.properties || {});
        if (data.data && component.deserialize) {
            component.deserialize(data.data);
        }
        
        return component;
    }
}

// Base Component Class
class Component {
    constructor(entity, properties = {}) {
        this.entity = entity;
        this.properties = properties;
        this.isEnabled = true;
        this.engine = entity.engine;
    }
    
    init() {
        // Override in subclasses
    }
    
    update(deltaTime) {
        // Override in subclasses
    }
    
    destroy() {
        // Override in subclasses
    }
    
    serialize() {
        return {
            properties: this.properties,
            isEnabled: this.isEnabled
        };
    }
    
    deserialize(data) {
        this.properties = data.properties || {};
        this.isEnabled = data.isEnabled !== undefined ? data.isEnabled : true;
    }
}

// Transform Component
class TransformComponent extends Component {
    init() {
        this.position = this.entity.transform.position;
        this.rotation = this.entity.transform.rotation;
        this.scale = this.entity.transform.scale;
        this.quaternion = this.entity.transform.quaternion;
    }
    
    setPosition(x, y, z) {
        this.position.set(x, y, z);
    }
    
    setRotation(x, y, z) {
        this.rotation.set(x, y, z);
    }
    
    setScale(x, y, z) {
        this.scale.set(x, y, z);
    }
    
    translate(x, y, z) {
        this.position.x += x;
        this.position.y += y;
        this.position.z += z;
    }
    
    rotate(x, y, z) {
        this.rotation.x += x;
        this.rotation.y += y;
        this.rotation.z += z;
    }
    
    lookAt(target) {
        this.entity.transform.lookAt(target);
    }
    
    getWorldPosition() {
        const worldPosition = new THREE.Vector3();
        this.entity.transform.getWorldPosition(worldPosition);
        return worldPosition;
    }
    
    serialize() {
        return {
            ...super.serialize(),
            position: { x: this.position.x, y: this.position.y, z: this.position.z },
            rotation: { x: this.rotation.x, y: this.rotation.y, z: this.rotation.z },
            scale: { x: this.scale.x, y: this.scale.y, z: this.scale.z }
        };
    }
}

// Render Component
class RenderComponent extends Component {
    init() {
        this.mesh = null;
        this.material = null;
        this.geometry = null;
        this.castShadow = this.properties.castShadow || true;
        this.receiveShadow = this.properties.receiveShadow || true;
        
        // Load model if specified
        if (this.properties.model) {
            this.loadModel(this.properties.model);
        } else if (this.properties.geometry && this.properties.material) {
            this.createMesh(this.properties.geometry, this.properties.material);
        }
    }
    
    async loadModel(modelUrl) {
        try {
            const model = await this.engine.assetManager.loadModel(modelUrl);
            this.setModel(model);
        } catch (error) {
            console.error(`Failed to load model: ${modelUrl}`, error);
        }
    }
    
    setModel(model) {
        if (this.mesh) {
            this.entity.transform.remove(this.mesh);
        }
        
        this.mesh = model.scene ? model.scene.clone(true) : model.clone();
        this.mesh.castShadow = this.castShadow;
        this.mesh.receiveShadow = this.receiveShadow;
        
        this.entity.transform.add(this.mesh);
        
        // Store reference to entity
        this.mesh.traverse(child => {
            child.userData.entity = this.entity;
        });
    }
    
    createMesh(geometry, material) {
        if (this.mesh) {
            this.entity.transform.remove(this.mesh);
        }
        
        this.geometry = geometry;
        this.material = material;
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.castShadow = this.castShadow;
        this.mesh.receiveShadow = this.receiveShadow;
        this.mesh.userData.entity = this.entity;
        
        this.entity.transform.add(this.mesh);
    }
    
    setMaterial(material) {
        if (this.mesh) {
            this.mesh.material = material;
            this.material = material;
        }
    }
    
    setVisible(visible) {
        if (this.mesh) {
            this.mesh.visible = visible;
        }
    }
    
    destroy() {
        if (this.mesh) {
            this.entity.transform.remove(this.mesh);
            
            // Dispose geometry and material
            if (this.geometry) this.geometry.dispose();
            if (this.material) {
                if (Array.isArray(this.material)) {
                    this.material.forEach(m => m.dispose());
                } else {
                    this.material.dispose();
                }
            }
            
            this.mesh = null;
        }
    }
    
    serialize() {
        const data = super.serialize();
        data.castShadow = this.castShadow;
        data.receiveShadow = this.receiveShadow;
        
        if (this.properties.model) {
            data.model = this.properties.model;
        }
        
        return data;
    }
}

// Movement Component
class MovementComponent extends Component {
    init() {
        this.speed = this.properties.speed || 5;
        this.rotationSpeed = this.properties.rotationSpeed || 2;
        this.velocity = new THREE.Vector3();
        this.acceleration = new THREE.Vector3();
        this.damping = this.properties.damping || 0.9;
        this.maxSpeed = this.properties.maxSpeed || 10;
        this.isGrounded = false;
        this.jumpForce = this.properties.jumpForce || 10;
        this.gravity = this.properties.gravity || -9.81;
        this.gravityEnabled = this.properties.gravityEnabled || false;
        
        this.input = {
            forward: 0,
            right: 0,
            jump: false
        };
    }
    
    update(deltaTime) {
        const transform = this.entity.getComponent(TransformComponent);
        if (!transform) return;
        
        // Apply gravity
        if (this.gravityEnabled) {
            this.velocity.y += this.gravity * deltaTime;
        }
        
        // Calculate movement direction
        const forward = new THREE.Vector3();
        const right = new THREE.Vector3();
        
        this.entity.transform.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        
        right.crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize();
        
        // Calculate movement vector
        const movement = new THREE.Vector3();
        movement.addScaledVector(forward, this.input.forward);
        movement.addScaledVector(right, this.input.right);
        
        if (movement.length() > 0) {
            movement.normalize();
            
            // Apply acceleration
            this.acceleration.copy(movement).multiplyScalar(this.speed);
            this.velocity.add(this.acceleration.multiplyScalar(deltaTime));
            
            // Limit speed
            const horizontalVelocity = new THREE.Vector3(this.velocity.x, 0, this.velocity.z);
            if (horizontalVelocity.length() > this.maxSpeed) {
                horizontalVelocity.normalize().multiplyScalar(this.maxSpeed);
                this.velocity.x = horizontalVelocity.x;
                this.velocity.z = horizontalVelocity.z;
            }
        }
        
        // Apply damping
        this.velocity.multiplyScalar(this.damping);
        
        // Apply jump
        if (this.input.jump && this.isGrounded) {
            this.velocity.y = this.jumpForce;
            this.isGrounded = false;
            this.input.jump = false;
        }
        
        // Apply movement
        transform.translate(
            this.velocity.x * deltaTime,
            this.velocity.y * deltaTime,
            this.velocity.z * deltaTime
        );
        
        // Reset input
        this.input.forward = 0;
        this.input.right = 0;
    }
    
    move(forward, right) {
        this.input.forward = Math.max(-1, Math.min(1, forward));
        this.input.right = Math.max(-1, Math.min(1, right));
    }
    
    jump() {
        this.input.jump = true;
    }
    
    setSpeed(speed) {
        this.speed = speed;
    }
    
    setGravityEnabled(enabled) {
        this.gravityEnabled = enabled;
    }
    
    serialize() {
        return {
            ...super.serialize(),
            speed: this.speed,
            rotationSpeed: this.rotationSpeed,
            maxSpeed: this.maxSpeed,
            jumpForce: this.jumpForce,
            gravity: this.gravity,
            gravityEnabled: this.gravityEnabled,
            damping: this.damping
        };
    }
}

// Physics Component
class PhysicsComponent extends Component {
    init() {
        this.body = null;
        this.mass = this.properties.mass || 1;
        this.shape = this.properties.shape || 'box';
        this.size = this.properties.size || new THREE.Vector3(1, 1, 1);
        this.friction = this.properties.friction || 0.3;
        this.restitution = this.properties.restitution || 0.3;
        
        if (this.engine.physicsWorld) {
            this.createPhysicsBody();
        }
    }
    
    createPhysicsBody() {
        const transform = this.entity.getComponent(TransformComponent);
        if (!transform) return;
        
        // Create shape
        let shape;
        switch (this.shape) {
            case 'box':
                shape = new CANNON.Box(new CANNON.Vec3(
                    this.size.x / 2,
                    this.size.y / 2,
                    this.size.z / 2
                ));
                break;
            case 'sphere':
                shape = new CANNON.Sphere(this.size.x / 2);
                break;
            case 'cylinder':
                shape = new CANNON.Cylinder(
                    this.size.x / 2,
                    this.size.x / 2,
                    this.size.y,
                    8
                );
                break;
            default:
                shape = new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5));
        }
        
        // Create body
        this.body = new CANNON.Body({
            mass: this.mass,
            position: new CANNON.Vec3(
                transform.position.x,
                transform.position.y,
                transform.position.z
            ),
            shape: shape,
            material: new CANNON.Material({
                friction: this.friction,
                restitution: this.restitution
            })
        });
        
        // Set quaternion from rotation
        const quaternion = new THREE.Quaternion().setFromEuler(transform.rotation);
        this.body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
        
        // Add to world
        this.engine.physicsWorld.addBody(this.body);
    }
    
    update(deltaTime) {
        if (!this.body || !this.isEnabled) return;
        
        const transform = this.entity.getComponent(TransformComponent);
        if (!transform) return;
        
        // Sync physics to transform
        transform.position.set(
            this.body.position.x,
            this.body.position.y,
            this.body.position.z
        );
        
        // Convert Cannon.js quaternion to Three.js rotation
        const quaternion = new THREE.Quaternion(
            this.body.quaternion.x,
            this.body.quaternion.y,
            this.body.quaternion.z,
            this.body.quaternion.w
        );
        transform.rotation.setFromQuaternion(quaternion);
    }
    
    applyForce(force, point = null) {
        if (this.body) {
            const cannonForce = new CANNON.Vec3(force.x, force.y, force.z);
            const cannonPoint = point ? new CANNON.Vec3(point.x, point.y, point.z) : this.body.position;
            this.body.applyForce(cannonForce, cannonPoint);
        }
    }
    
    setVelocity(velocity) {
        if (this.body) {
            this.body.velocity.set(velocity.x, velocity.y, velocity.z);
        }
    }
    
    destroy() {
        if (this.body && this.engine.physicsWorld) {
            this.engine.physicsWorld.removeBody(this.body);
        }
    }
    
    serialize() {
        return {
            ...super.serialize(),
            mass: this.mass,
            shape: this.shape,
            size: { x: this.size.x, y: this.size.y, z: this.size.z },
            friction: this.friction,
            restitution: this.restitution
        };
    }
}

// Camera Component
class CameraComponent extends Component {
    init() {
        this.camera = this.properties.camera || this.engine.camera;
        this.followTarget = null;
        this.offset = this.properties.offset || new THREE.Vector3(0, 5, 10);
        this.smoothness = this.properties.smoothness || 0.1;
        this.lookAtTarget = this.properties.lookAtTarget || null;
        this.isMainCamera = this.properties.isMainCamera || false;
        
        if (this.isMainCamera) {
            this.engine.camera = this.camera;
        }
    }
    
    update(deltaTime) {
        if (this.followTarget) {
            this.follow(deltaTime);
        }
        
        if (this.lookAtTarget) {
            this.lookAt(deltaTime);
        }
    }
    
    follow(deltaTime) {
        const targetPosition = this.followTarget.getWorldPosition(new THREE.Vector3());
        targetPosition.add(this.offset);
        
        // Smooth interpolation
        this.camera.position.lerp(targetPosition, this.smoothness * deltaTime * 60);
    }
    
    lookAt(deltaTime) {
        const target = this.lookAtTarget.getWorldPosition(new THREE.Vector3());
        this.camera.lookAt(target);
    }
    
    setFollowTarget(target, offset = null) {
        this.followTarget = target;
        if (offset) this.offset.copy(offset);
    }
    
    setLookAtTarget(target) {
        this.lookAtTarget = target;
    }
    
    setSmoothness(smoothness) {
        this.smoothness = smoothness;
    }
    
    serialize() {
        return {
            ...super.serialize(),
            offset: { x: this.offset.x, y: this.offset.y, z: this.offset.z },
            smoothness: this.smoothness,
            isMainCamera: this.isMainCamera
        };
    }
}

// Script Component
class ScriptComponent extends Component {
    init() {
        this.script = this.properties.script || null;
        this.scriptInstance = null;
        
        if (this.script) {
            this.loadScript();
        }
    }
    
    async loadScript() {
        try {
            if (typeof this.script === 'string') {
                // Load external script
                const response = await fetch(this.script);
                const scriptText = await response.text();
                this.createScriptInstance(scriptText);
            } else if (typeof this.script === 'function') {
                // Use provided function
                this.createScriptInstance(this.script.toString());
            }
        } catch (error) {
            console.error("Failed to load script:", error);
        }
    }
    
    createScriptInstance(scriptText) {
        try {
            // Create a function from the script text
            const scriptFunc = new Function('entity', 'engine', 'deltaTime', `
                ${scriptText}
                return {
                    start: typeof start === 'function' ? start : null,
                    update: typeof update === 'function' ? update : null,
                    destroy: typeof destroy === 'function' ? destroy : null
                };
            `);
            
            this.scriptInstance = scriptFunc(this.entity, this.engine, this.engine.deltaTime);
            
            // Call start method if exists
            if (this.scriptInstance.start) {
                this.scriptInstance.start();
            }
        } catch (error) {
            console.error("Failed to create script instance:", error);
        }
    }
    
    update(deltaTime) {
        if (this.scriptInstance && this.scriptInstance.update) {
            try {
                this.scriptInstance.update(deltaTime);
            } catch (error) {
                console.error("Script update error:", error);
            }
        }
    }
    
    destroy() {
        if (this.scriptInstance && this.scriptInstance.destroy) {
            try {
                this.scriptInstance.destroy();
            } catch (error) {
                console.error("Script destroy error:", error);
            }
        }
    }
    
    serialize() {
        return {
            ...super.serialize(),
            script: this.script
        };
    }
}

// Enhanced Entity Manager
class EntityManager {
    constructor(engine) {
        this.engine = engine;
        this.entities = new Map();
        this.entityGroups = new Map();
        this.nextEntityId = 1;
    }
    
    async initialize() {
        console.log("Entity Manager initialized");
    }
    
    createEntity(name = 'New Entity', template = null) {
        const entity = new Entity(name, this.engine);
        
        if (template) {
            this.applyTemplate(entity, template);
        }
        
        this.entities.set(entity.id, entity);
        
        // Add to groups based on tags
        entity.tags.forEach(tag => {
            if (!this.entityGroups.has(tag)) {
                this.entityGroups.set(tag, new Set());
            }
            this.entityGroups.get(tag).add(entity);
        });
        
        this.engine.eventSystem.emit('entityCreated', { entity });
        return entity;
    }
    
    applyTemplate(entity, template) {
        // Apply template properties
        if (template.components) {
            for (const compData of template.components) {
                const componentClass = this.engine.componentRegistry.getComponentClass(compData.type);
                if (componentClass) {
                    const component = entity.addComponent(componentClass, compData.properties || {});
                    if (compData.data && component.deserialize) {
                        component.deserialize(compData.data);
                    }
                }
            }
        }
        
        if (template.tags) {
            template.tags.forEach(tag => entity.tags.add(tag));
        }
    }
    
    addEntity(entity) {
        this.entities.set(entity.id, entity);
        return entity;
    }
    
    removeEntity(entity) {
        if (this.entities.has(entity.id)) {
            entity.destroy();
            this.entities.delete(entity.id);
            
            // Remove from groups
            this.entityGroups.forEach(group => group.delete(entity));
            
            this.engine.eventSystem.emit('entityRemoved', { entity });
        }
    }
    
    findEntity(name) {
        for (const entity of this.entities.values()) {
            if (entity.name === name) {
                return entity;
            }
        }
        return null;
    }
    
    findEntitiesByTag(tag) {
        return Array.from(this.entityGroups.get(tag) || []);
    }
    
    findEntitiesByComponent(componentType) {
        const result = [];
        for (const entity of this.entities.values()) {
            if (entity.hasComponent(componentType)) {
                result.push(entity);
            }
        }
        return result;
    }
    
    getEntityCount() {
        return this.entities.size;
    }
    
    getAllEntities() {
        return Array.from(this.entities.values());
    }
    
    update(deltaTime) {
        for (const entity of this.entities.values()) {
            if (entity.isActive) {
                entity.update(deltaTime);
            }
        }
    }
    
    serialize() {
        const entities = [];
        for (const entity of this.entities.values()) {
            entities.push(entity.serialize());
        }
        
        return {
            entities: entities,
            nextEntityId: this.nextEntityId
        };
    }
    
    async deserialize(data) {
        this.entities.clear();
        this.entityGroups.clear();
        
        if (data.nextEntityId) {
            this.nextEntityId = data.nextEntityId;
        }
        
        for (const entityData of data.entities) {
            const entity = new Entity(entityData.name, this.engine);
            entity.deserialize(entityData);
            this.entities.set(entity.id, entity);
        }
    }
}

// Enhanced System Manager
class SystemManager {
    constructor() {
        this.systems = new Map();
        this.updateOrder = [];
    }
    
    async initialize() {
        console.log("System Manager initialized");
    }
    
    addSystem(system, priority = 0) {
        const systemName = system.constructor.name;
        
        if (this.systems.has(systemName)) {
            console.warn(`System ${systemName} already exists`);
            return;
        }
        
        this.systems.set(systemName, system);
        this.updateOrder.push({ system, priority });
        
        // Sort by priority
        this.updateOrder.sort((a, b) => b.priority - a.priority);
        
        // Initialize system
        if (system.initialize) {
            system.initialize();
        }
    }
    
    removeSystem(system) {
        const systemName = system.constructor.name;
        
        if (this.systems.has(systemName)) {
            if (system.destroy) {
                system.destroy();
            }
            
            this.systems.delete(systemName);
            this.updateOrder = this.updateOrder.filter(item => item.system !== system);
        }
    }
    
    getSystem(systemType) {
        return this.systems.get(systemType.name);
    }
    
    update(deltaTime) {
        for (const { system } of this.updateOrder) {
            if (system.update) {
                system.update(deltaTime);
            }
        }
    }
    
    destroy() {
        for (const system of this.systems.values()) {
            if (system.destroy) {
                system.destroy();
            }
        }
        
        this.systems.clear();
        this.updateOrder = [];
    }
}

// Base System
class System {
    constructor(engine) {
        this.engine = engine;
        this.isEnabled = true;
    }
    
    initialize() {
        // Override in subclasses
    }
    
    update(deltaTime) {
        // Override in subclasses
    }
    
    destroy() {
        // Override in subclasses
    }
}

// Render System
class RenderSystem extends System {
    initialize() {
        this.entities = [];
    }
    
    update(deltaTime) {
        // This system doesn't need to update entities individually
        // The engine's render method handles the actual rendering
    }
    
    addEntity(entity) {
        if (entity.hasComponent(RenderComponent)) {
            this.entities.push(entity);
        }
    }
    
    removeEntity(entity) {
        const index = this.entities.indexOf(entity);
        if (index !== -1) {
            this.entities.splice(index, 1);
        }
    }
}

// Movement System
class MovementSystem extends System {
    initialize() {
        this.entities = [];
    }
    
    update(deltaTime) {
        for (const entity of this.entities) {
            const movement = entity.getComponent(MovementComponent);
            if (movement && movement.isEnabled) {
                movement.update(deltaTime);
            }
        }
    }
    
    addEntity(entity) {
        if (entity.hasComponent(MovementComponent)) {
            this.entities.push(entity);
        }
    }
    
    removeEntity(entity) {
        const index = this.entities.indexOf(entity);
        if (index !== -1) {
            this.entities.splice(index, 1);
        }
    }
}

// Physics System
class PhysicsSystem extends System {
    initialize() {
        this.entities = [];
    }
    
    update(deltaTime) {
        for (const entity of this.entities) {
            const physics = entity.getComponent(PhysicsComponent);
            if (physics && physics.isEnabled) {
                physics.update(deltaTime);
            }
        }
    }
    
    addEntity(entity) {
        if (entity.hasComponent(PhysicsComponent)) {
            this.entities.push(entity);
        }
    }
    
    removeEntity(entity) {
        const index = this.entities.indexOf(entity);
        if (index !== -1) {
            this.entities.splice(index, 1);
        }
    }
}

// Animation System
class AnimationSystem extends System {
    initialize() {
        this.entities = [];
        this.mixers = [];
    }
    
    update(deltaTime) {
        for (const mixer of this.mixers) {
            mixer.update(deltaTime);
        }
    }
    
    addEntity(entity) {
        const render = entity.getComponent(RenderComponent);
        if (render && render.mesh && render.mesh.animations && render.mesh.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(render.mesh);
            this.mixers.push(mixer);
            
            // Store reference to mixer
            render.mixer = mixer;
        }
    }
    
    removeEntity(entity) {
        const render = entity.getComponent(RenderComponent);
        if (render && render.mixer) {
            const index = this.mixers.indexOf(render.mixer);
            if (index !== -1) {
                this.mixers.splice(index, 1);
            }
            render.mixer = null;
        }
    }
}

// Camera System
class CameraSystem extends System {
    initialize() {
        this.entities = [];
        this.mainCamera = null;
    }
    
    update(deltaTime) {
        for (const entity of this.entities) {
            const camera = entity.getComponent(CameraComponent);
            if (camera && camera.isEnabled) {
                camera.update(deltaTime);
                
                if (camera.isMainCamera) {
                    this.mainCamera = camera;
                }
            }
        }
    }
    
    addEntity(entity) {
        if (entity.hasComponent(CameraComponent)) {
            this.entities.push(entity);
        }
    }
    
    removeEntity(entity) {
        const index = this.entities.indexOf(entity);
        if (index !== -1) {
            this.entities.splice(index, 1);
        }
    }
    
    setMainCamera(entity) {
        const camera = entity.getComponent(CameraComponent);
        if (camera) {
            camera.isMainCamera = true;
            this.mainCamera = camera;
            this.engine.camera = camera.camera;
        }
    }
}

// Enhanced Input Manager
class InputManager {
    constructor() {
        this.keys = {};
        this.previousKeys = {};
        this.mouse = {
            position: { x: 0, y: 0 },
            delta: { x: 0, y: 0 },
            buttons: new Array(5).fill(false),
            previousButtons: new Array(5).fill(false),
            wheel: 0
        };
        this.touch = {
            touches: [],
            previousTouches: []
        };
        this.gamepads = [];
        this.actions = new Map();
        this.axis = new Map();
        
        this.setupEventListeners();
    }
    
    async initialize() {
        console.log("Input Manager initialized");
    }
    
    setupEventListeners() {
        // Keyboard events
        window.addEventListener('keydown', (e) => {
            if (!e.repeat) {
                this.keys[e.code] = true;
            }
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
        
        // Mouse events
        window.addEventListener('mousemove', (e) => {
            this.mouse.position.x = e.clientX;
            this.mouse.position.y = e.clientY;
            this.mouse.delta.x = e.movementX || 0;
            this.mouse.delta.y = e.movementY || 0;
        });
        
        window.addEventListener('mousedown', (e) => {
            if (e.button >= 0 && e.button < 5) {
                this.mouse.buttons[e.button] = true;
            }
        });
        
        window.addEventListener('mouseup', (e) => {
            if (e.button >= 0 && e.button < 5) {
                this.mouse.buttons[e.button] = false;
            }
        });
        
        window.addEventListener('wheel', (e) => {
            this.mouse.wheel = e.deltaY;
        });
        
        // Touch events
        window.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.touch.touches = Array.from(e.touches);
        });
        
        window.addEventListener('touchmove', (e) => {
            e.preventDefault();
            this.touch.touches = Array.from(e.touches);
        });
        
        window.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.touch.touches = Array.from(e.touches);
        });
        
        // Gamepad events
        window.addEventListener('gamepadconnected', (e) => {
            console.log('Gamepad connected:', e.gamepad);
            this.gamepads[e.gamepad.index] = e.gamepad;
        });
        
        window.addEventListener('gamepaddisconnected', (e) => {
            console.log('Gamepad disconnected:', e.gamepad);
            this.gamepads[e.gamepad.index] = null;
        });
        
        // Prevent context menu on right click
        window.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        });
    }
    
    update() {
        // Update gamepads
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (let i = 0; i < gamepads.length; i++) {
            if (gamepads[i]) {
                this.gamepads[i] = gamepads[i];
            }
        }
        
        // Reset deltas
        this.mouse.delta.x = 0;
        this.mouse.delta.y = 0;
        this.mouse.wheel = 0;
    }
    
    // Action mapping
    mapAction(actionName, keyCode, gamepadButton = -1) {
        if (!this.actions.has(actionName)) {
            this.actions.set(actionName, { keys: [], gamepadButtons: [] });
        }
        
        const action = this.actions.get(actionName);
        action.keys.push(keyCode);
        
        if (gamepadButton >= 0) {
            action.gamepadButtons.push(gamepadButton);
        }
    }
    
    mapAxis(axisName, positiveKey = null, negativeKey = null, gamepadAxis = -1) {
        if (!this.axis.has(axisName)) {
            this.axis.set(axisName, {
                positiveKey,
                negativeKey,
                gamepadAxis,
                value: 0
            });
        }
    }
    
    // Input queries
    isKeyDown(keyCode) {
        return this.keys[keyCode] === true;
    }
    
    isKeyPressed(keyCode) {
        return this.keys[keyCode] === true && this.previousKeys[keyCode] !== true;
    }
    
    isKeyReleased(keyCode) {
        return this.keys[keyCode] === false && this.previousKeys[keyCode] === true;
    }
    
    isMouseButtonDown(button) {
        return button >= 0 && button < 5 && this.mouse.buttons[button] === true;
    }
    
    isMouseButtonPressed(button) {
        return button >= 0 && button < 5 && 
               this.mouse.buttons[button] === true && 
               this.mouse.previousButtons[button] !== true;
    }
    
    isMouseButtonReleased(button) {
        return button >= 0 && button < 5 && 
               this.mouse.buttons[button] === false && 
               this.mouse.previousButtons[button] === true;
    }
    
    getMousePosition() {
        return { ...this.mouse.position };
    }
    
    getMouseDelta() {
        return { ...this.mouse.delta };
    }
    
    getMouseWheel() {
        return this.mouse.wheel;
    }
    
    // Action queries
    getAction(actionName) {
        const action = this.actions.get(actionName);
        if (!action) return false;
        
        // Check keyboard
        for (const key of action.keys) {
            if (this.isKeyDown(key)) {
                return true;
            }
        }
        
        // Check gamepad
        for (const gamepad of this.gamepads) {
            if (gamepad) {
                for (const buttonIndex of action.gamepadButtons) {
                    if (buttonIndex >= 0 && buttonIndex < gamepad.buttons.length) {
                        if (gamepad.buttons[buttonIndex].pressed) {
                            return true;
                        }
                    }
                }
            }
        }
        
        return false;
    }
    
    getAxis(axisName) {
        const axis = this.axis.get(axisName);
        if (!axis) return 0;
        
        let value = 0;
        
        // Keyboard input
        if (axis.positiveKey && this.isKeyDown(axis.positiveKey)) {
            value += 1;
        }
        if (axis.negativeKey && this.isKeyDown(axis.negativeKey)) {
            value -= 1;
        }
        
        // Gamepad input
        for (const gamepad of this.gamepads) {
            if (gamepad && axis.gamepadAxis >= 0 && axis.gamepadAxis < gamepad.axes.length) {
                const axisValue = gamepad.axes[axis.gamepadAxis];
                if (Math.abs(axisValue) > 0.1) { // Deadzone
                    value += axisValue;
                }
            }
        }
        
        // Clamp value
        return Math.max(-1, Math.min(1, value));
    }
    
    // Touch input
    getTouchCount() {
        return this.touch.touches.length;
    }
    
    getTouch(index) {
        return this.touch.touches[index] || null;
    }
    
    // Gamepad helpers
    getGamepad(index = 0) {
        return this.gamepads[index] || null;
    }
    
    isGamepadButtonDown(gamepadIndex, buttonIndex) {
        const gamepad = this.getGamepad(gamepadIndex);
        if (!gamepad || buttonIndex >= gamepad.buttons.length) return false;
        return gamepad.buttons[buttonIndex].pressed;
    }
    
    getGamepadAxis(gamepadIndex, axisIndex) {
        const gamepad = this.getGamepad(gamepadIndex);
        if (!gamepad || axisIndex >= gamepad.axes.length) return 0;
        return gamepad.axes[axisIndex];
    }
    
    // Save/load input configuration
    saveConfig() {
        const config = {
            actions: {},
            axis: {}
        };
        
        for (const [name, action] of this.actions) {
            config.actions[name] = action;
        }
        
        for (const [name, axis] of this.axis) {
            config.axis[name] = axis;
        }
        
        return config;
    }
    
    loadConfig(config) {
        if (config.actions) {
            for (const [name, action] of Object.entries(config.actions)) {
                this.actions.set(name, action);
            }
        }
        
        if (config.axis) {
            for (const [name, axis] of Object.entries(config.axis)) {
                this.axis.set(name, axis);
            }
        }
    }
}

// Enhanced Asset Manager
class AssetManager {
    constructor() {
        this.assets = new Map();
        this.loaders = new Map();
        this.loadingQueue = [];
        this.loadingPromises = new Map();
        
        this.setupLoaders();
    }
    
    async initialize() {
        console.log("Asset Manager initialized");
    }
    
    setupLoaders() {
    try {
        // Check if THREE is available
        if (!window.THREE) {
            throw new Error('THREE.js is not loaded');
        }
        
        // Three.js loaders - check if each loader exists
        if (THREE.GLTFLoader) {
            this.loaders.set('gltf', new THREE.GLTFLoader());
        } else {
            console.warn('THREE.GLTFLoader not available');
        }
        
        if (THREE.TextureLoader) {
            this.loaders.set('texture', new THREE.TextureLoader());
        }
        
        if (THREE.CubeTextureLoader) {
            this.loaders.set('cubeTexture', new THREE.CubeTextureLoader());
        }
        
        if (THREE.AudioLoader) {
            this.loaders.set('audio', new THREE.AudioLoader());
        } else {
            console.warn('THREE.AudioLoader not available - make sure three.js includes audio support');
        }
        
        if (THREE.FontLoader) {
            this.loaders.set('font', new THREE.FontLoader());
        }
        
        // JSON loader for game data
        this.loaders.set('json', {
            load: (url) => fetch(url).then(response => response.json())
        });
        
        // Fallback for missing loaders
        this.loaders.set('model', this.loaders.get('gltf') || {
            load: (url) => Promise.reject(new Error('GLTFLoader not available'))
        });
        
    } catch (error) {
        console.error('Failed to setup loaders:', error);
        
        // Set up fallback loaders
        this.setupFallbackLoaders();
    }
}

setupFallbackLoaders() {
    // Basic texture loader fallback
    this.loaders.set('texture', {
        load: (url) => {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    ctx.drawImage(img, 0, 0);
                    resolve(canvas);
                };
                img.onerror = reject;
                img.src = url;
            });
        }
    });
    
    // JSON loader
    this.loaders.set('json', {
        load: (url) => fetch(url).then(response => response.json())
    });
    
    console.warn('Using fallback loaders - some features may be limited');
}
    
    async loadAssets(assetList, onProgress = null) {
        const total = assetList.length;
        let loaded = 0;
        
        const results = {};
        const loadPromises = [];
        
        for (const asset of assetList) {
            const promise = this.loadAsset(asset.url, asset.type, asset.options || {})
                .then(assetData => {
                    results[asset.name || asset.url] = assetData;
                    loaded++;
                    
                    if (onProgress) {
                        onProgress({
                            percentage: (loaded / total) * 100,
                            loaded,
                            total,
                            asset: asset.name || asset.url
                        });
                    }
                })
                .catch(error => {
                    console.error(`Failed to load asset: ${asset.url}`, error);
                    results[asset.name || asset.url] = null;
                    loaded++;
                });
            
            loadPromises.push(promise);
        }
        
        await Promise.all(loadPromises);
        return results;
    }
    
    async loadAsset(url, type = 'auto', options = {}) {
        // Check cache first
        if (this.assets.has(url)) {
            return this.assets.get(url);
        }
        
        // Check if already loading
        if (this.loadingPromises.has(url)) {
            return this.loadingPromises.get(url);
        }
        
        // Determine type from extension if auto
        let assetType = type;
        if (type === 'auto') {
            const extension = url.split('.').pop().toLowerCase();
            const typeMap = {
                'gltf': 'gltf',
                'glb': 'gltf',
                'jpg': 'texture',
                'jpeg': 'texture',
                'png': 'texture',
                'webp': 'texture',
                'mp3': 'audio',
                'wav': 'audio',
                'ogg': 'audio',
                'json': 'json'
            };
            assetType = typeMap[extension] || 'texture';
        }
        
        // Create loading promise
        const loadPromise = this.loadWithLoader(url, assetType, options);
        this.loadingPromises.set(url, loadPromise);
        
        try {
            const assetData = await loadPromise;
            this.assets.set(url, assetData);
            this.loadingPromises.delete(url);
            return assetData;
        } catch (error) {
            this.loadingPromises.delete(url);
            throw error;
        }
    }
    
    async loadWithLoader(url, type, options) {
        const loader = this.loaders.get(type);
        if (!loader) {
            throw new Error(`No loader found for type: ${type}`);
        }
        
        return new Promise((resolve, reject) => {
            // Add query parameter to prevent caching if needed
            const cacheBustUrl = options.cacheBust ? `${url}?t=${Date.now()}` : url;
            
            loader.load(
                cacheBustUrl,
                (data) => {
                    // Apply options
                    if (type === 'texture') {
                        if (options.repeat) {
                            data.wrapS = data.wrapT = THREE.RepeatWrapping;
                            data.repeat.set(options.repeat.x || 1, options.repeat.y || 1);
                        }
                        if (options.encoding) {
                            data.encoding = options.encoding;
                        }
                        if (options.anisotropy) {
                            data.anisotropy = options.anisotropy;
                        }
                    }
                    
                    resolve(data);
                },
                (progress) => {
                    // Progress callback
                    if (options.onProgress) {
                        options.onProgress(progress);
                    }
                },
                (error) => {
                    reject(error);
                }
            );
        });
    }
    
    async loadModel(url, options = {}) {
        return this.loadAsset(url, 'gltf', options);
    }
    
    async loadTexture(url, options = {}) {
        return this.loadAsset(url, 'texture', options);
    }
    
    async loadAudio(url, options = {}) {
        return this.loadAsset(url, 'audio', options);
    }
    
    async loadJSON(url, options = {}) {
        return this.loadAsset(url, 'json', options);
    }
    
    getAsset(url) {
        return this.assets.get(url);
    }
    
    unloadAsset(url) {
        const asset = this.assets.get(url);
        if (asset) {
            // Dispose Three.js objects
            if (asset.dispose) {
                asset.dispose();
            } else if (asset.geometry && asset.material) {
                asset.geometry.dispose();
                if (Array.isArray(asset.material)) {
                    asset.material.forEach(m => m.dispose());
                } else {
                    asset.material.dispose();
                }
            } else if (asset.isTexture) {
                asset.dispose();
            }
            
            this.assets.delete(url);
        }
    }
    
    clear() {
        for (const url of this.assets.keys()) {
            this.unloadAsset(url);
        }
        this.assets.clear();
    }
    
    preloadAssets(assetList) {
        return this.loadAssets(assetList);
    }
}

// Audio System
class AudioSystem {
    constructor() {
        this.listener = null;
        this.sounds = new Map();
        this.audioContext = null;
        this.masterVolume = 1.0;
        this.isMuted = false;
    }
    
    async initialize() {
        // Create audio context
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        // Create Three.js audio listener
        this.listener = new THREE.AudioListener();
        
        console.log("Audio System initialized");
    }
    
    async loadSound(name, url) {
        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            
            this.sounds.set(name, audioBuffer);
            return audioBuffer;
        } catch (error) {
            console.error(`Failed to load sound: ${name}`, error);
            throw error;
        }
    }
    
    play(name, options = {}) {
        if (this.isMuted) return null;
        
        const audioBuffer = this.sounds.get(name);
        if (!audioBuffer) {
            console.warn(`Sound not found: ${name}`);
            return null;
        }
        
        const source = this.audioContext.createBufferSource();
        const gainNode = this.audioContext.createGain();
        
        source.buffer = audioBuffer;
        source.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        // Apply options
        if (options.volume !== undefined) {
            gainNode.gain.value = options.volume * this.masterVolume;
        } else {
            gainNode.gain.value = this.masterVolume;
        }
        
        if (options.loop) {
            source.loop = true;
        }
        
        if (options.playbackRate) {
            source.playbackRate.value = options.playbackRate;
        }
        
        source.start();
        
        // Return controller object
        return {
            stop: () => source.stop(),
            setVolume: (volume) => {
                gainNode.gain.value = volume * this.masterVolume;
            },
            setLoop: (loop) => {
                source.loop = loop;
            },
            setPlaybackRate: (rate) => {
                source.playbackRate.value = rate;
            }
        };
    }
    
    setMasterVolume(volume) {
        this.masterVolume = Math.max(0, Math.min(1, volume));
    }
    
    mute() {
        this.isMuted = true;
    }
    
    unmute() {
        this.isMuted = false;
    }
    
    stopAll() {
        // Note: This is a simplified implementation
        // In a real implementation, you'd need to track all playing sources
    }
}

// Event System
class EventSystem {
    constructor() {
        this.events = new Map();
    }
    
    on(event, callback, once = false) {
        if (!this.events.has(event)) {
            this.events.set(event, []);
        }
        
        const handlers = this.events.get(event);
        handlers.push({ callback, once });
        
        // Return unsubscribe function
        return () => this.off(event, callback);
    }
    
    once(event, callback) {
        return this.on(event, callback, true);
    }
    
    off(event, callback) {
        if (!this.events.has(event)) return;
        
        const handlers = this.events.get(event);
        const index = handlers.findIndex(h => h.callback === callback);
        
        if (index !== -1) {
            handlers.splice(index, 1);
        }
    }
    
    emit(event, data = null) {
        if (!this.events.has(event)) return;
        
        const handlers = this.events.get(event);
        const handlersToRemove = [];
        
        for (let i = 0; i < handlers.length; i++) {
            const handler = handlers[i];
            
            try {
                handler.callback(data);
                
                if (handler.once) {
                    handlersToRemove.push(i);
                }
            } catch (error) {
                console.error(`Error in event handler for ${event}:`, error);
            }
        }
        
        // Remove once handlers
        for (let i = handlersToRemove.length - 1; i >= 0; i--) {
            handlers.splice(handlersToRemove[i], 1);
        }
    }
    
    clear(event = null) {
        if (event) {
            this.events.delete(event);
        } else {
            this.events.clear();
        }
    }
}

// Game Loop
class GameLoop {
    constructor(engine) {
        this.engine = engine;
        this.isRunning = false;
        this.lastTime = 0;
        this.accumulator = 0;
        this.timestep = 1 / 60; // 60 FPS
        this.targetFPS = 60;
        this.frameInterval = 1000 / this.targetFPS;
        this.then = 0;
        this.frameCount = 0;
        this.fps = 0;
        this.fpsUpdateInterval = 1000; // Update FPS every second
        this.lastFpsUpdate = 0;
    }
    
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.lastTime = performance.now();
        this.then = performance.now();
        this.frameCount = 0;
        this.lastFpsUpdate = this.lastTime;
        
        this.gameLoop();
    }
    
    stop() {
        this.isRunning = false;
    }
    
    gameLoop() {
        if (!this.isRunning) return;
        
        requestAnimationFrame(this.gameLoop.bind(this));
        
        const now = performance.now();
        const elapsed = now - this.then;
        
        if (elapsed > this.frameInterval) {
            this.then = now - (elapsed % this.frameInterval);
            
            // Calculate delta time
            const currentTime = performance.now();
            let deltaTime = (currentTime - this.lastTime) / 1000;
            this.lastTime = currentTime;
            
            // Cap delta time to prevent spiral of death
            deltaTime = Math.min(deltaTime, 0.1);
            
            // Update FPS counter
            this.frameCount++;
            if (currentTime - this.lastFpsUpdate >= this.fpsUpdateInterval) {
                this.fps = Math.round((this.frameCount * 1000) / (currentTime - this.lastFpsUpdate));
                this.frameCount = 0;
                this.lastFpsUpdate = currentTime;
            }
            
            // Update engine
            this.engine.update(deltaTime);
            this.engine.render();
            
            // Update performance stats
            this.engine.performanceStats.fps = this.fps;
        }
    }
    
    setTargetFPS(fps) {
        this.targetFPS = Math.max(1, Math.min(120, fps));
        this.frameInterval = 1000 / this.targetFPS;
    }
}

// Visual Builder - Drag-and-drop game creation interface
class VisualBuilder {
    constructor(engine) {
        this.engine = engine;
        this.isVisible = false;
        this.selectedEntity = null;
        this.toolMode = 'select'; // 'select', 'move', 'rotate', 'scale'
        this.gridVisible = true;
        this.gridSize = 1;
        this.snapToGrid = true;
        
        this.setupUI();
        this.setupEventHandlers();
    }
    
    setupUI() {
        // Create builder container
        this.container = document.createElement('div');
        this.container.id = 'hexgame-builder';
        this.container.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(30, 30, 30, 0.95);
            color: white;
            font-family: 'Segoe UI', Arial, sans-serif;
            display: none;
            z-index: 1000;
            overflow: hidden;
        `;
        
        // Create main layout
        this.container.innerHTML = `
            <div style="display: flex; height: 100%;">
                <!-- Left sidebar - Entity list and components -->
                <div id="builder-sidebar" style="width: 300px; background: #252525; border-right: 1px solid #444; overflow-y: auto;">
                    <div style="padding: 20px;">
                        <h2 style="margin-top: 0;">HexGame Builder</h2>
                        
                        <div style="margin-bottom: 20px;">
                            <h3>Entities</h3>
                            <div id="entity-list" style="max-height: 300px; overflow-y: auto; margin-bottom: 20px;"></div>
                            <button id="add-entity-btn" style="width: 100%; padding: 10px; background: #4444ff; color: white; border: none; border-radius: 4px; cursor: pointer;">
                                + Add Entity
                            </button>
                        </div>
                        
                        <div id="component-panel" style="display: none;">
                            <h3>Components</h3>
                            <div id="component-list"></div>
                            <button id="add-component-btn" style="width: 100%; padding: 10px; background: #44aa44; color: white; border: none; border-radius: 4px; cursor: pointer; margin-top: 10px;">
                                + Add Component
                            </button>
                        </div>
                    </div>
                </div>
                
                <!-- Center - Viewport -->
                <div style="flex: 1; position: relative;">
                    <div id="builder-viewport" style="width: 100%; height: 100%; position: relative;">
                        <div style="position: absolute; top: 10px; left: 10px; background: rgba(0,0,0,0.5); padding: 10px; border-radius: 4px;">
                            <div>Tool: <span id="current-tool">Select</span></div>
                            <div>Grid: <span id="grid-status">On</span></div>
                            <div>Snap: <span id="snap-status">On</span></div>
                        </div>
                    </div>
                </div>
                
                <!-- Right sidebar - Properties -->
                <div id="properties-sidebar" style="width: 300px; background: #252525; border-left: 1px solid #444; overflow-y: auto; padding: 20px;">
                    <h3>Properties</h3>
                    <div id="properties-panel">
                        <p style="color: #888;">Select an entity to edit properties</p>
                    </div>
                </div>
            </div>
            
            <!-- Top toolbar -->
            <div style="position: absolute; top: 0; left: 300px; right: 300px; background: #1a1a1a; padding: 10px; display: flex; gap: 10px; border-bottom: 1px solid #444;">
                <button id="select-tool" class="tool-btn active" title="Select (Q)">✥</button>
                <button id="move-tool" class="tool-btn" title="Move (W)">↔</button>
                <button id="rotate-tool" class="tool-btn" title="Rotate (E)">↻</button>
                <button id="scale-tool" class="tool-btn" title="Scale (R)">⇲</button>
                <div style="flex: 1;"></div>
                <button id="toggle-grid" class="tool-btn active" title="Toggle Grid (G)">#</button>
                <button id="toggle-snap" class="tool-btn active" title="Toggle Snap (S)">▣</button>
                <button id="play-btn" style="background: #44aa44;" title="Play (P)">▶</button>
                <button id="save-btn" title="Save">💾</button>
                <button id="close-builder" style="background: #ff4444;" title="Close (Esc)">✕</button>
            </div>
        `;
        
        document.body.appendChild(this.container);
        
        // Add CSS for tool buttons
        const style = document.createElement('style');
        style.textContent = `
            .tool-btn {
                padding: 8px 12px;
                background: #333;
                color: white;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-size: 16px;
            }
            .tool-btn:hover {
                background: #444;
            }
            .tool-btn.active {
                background: #4444ff;
            }
            #builder-viewport canvas {
                width: 100% !important;
                height: 100% !important;
            }
        `;
        document.head.appendChild(style);
    }
    
    setupEventHandlers() {
        // Tool buttons
        document.getElementById('select-tool').addEventListener('click', () => this.setToolMode('select'));
        document.getElementById('move-tool').addEventListener('click', () => this.setToolMode('move'));
        document.getElementById('rotate-tool').addEventListener('click', () => this.setToolMode('rotate'));
        document.getElementById('scale-tool').addEventListener('click', () => this.setToolMode('scale'));
        document.getElementById('toggle-grid').addEventListener('click', () => this.toggleGrid());
        document.getElementById('toggle-snap').addEventListener('click', () => this.toggleSnap());
        document.getElementById('play-btn').addEventListener('click', () => this.play());
        document.getElementById('save-btn').addEventListener('click', () => this.save());
        document.getElementById('close-builder').addEventListener('click', () => this.hide());
        
        // Entity buttons
        document.getElementById('add-entity-btn').addEventListener('click', () => this.showAddEntityDialog());
        document.getElementById('add-component-btn').addEventListener('click', () => this.showAddComponentDialog());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (!this.isVisible) return;
            
            switch (e.key) {
                case 'Escape':
                    this.hide();
                    break;
                case 'q':
                    this.setToolMode('select');
                    break;
                case 'w':
                    this.setToolMode('move');
                    break;
                case 'e':
                    this.setToolMode('rotate');
                    break;
                case 'r':
                    this.setToolMode('scale');
                    break;
                case 'g':
                    this.toggleGrid();
                    break;
                case 's':
                    this.toggleSnap();
                    break;
                case 'p':
                    this.play();
                    break;
                case 'Delete':
                    if (this.selectedEntity) {
                        this.deleteSelectedEntity();
                    }
                    break;
            }
        });
    }
    
    show() {
        this.isVisible = true;
        this.container.style.display = 'block';
        this.updateEntityList();
        this.engine.eventSystem.emit('builderShown');
    }
    
    hide() {
        this.isVisible = false;
        this.container.style.display = 'none';
        this.selectedEntity = null;
        this.engine.eventSystem.emit('builderHidden');
    }
    
    setToolMode(mode) {
        this.toolMode = mode;
        
        // Update UI
        document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(`${mode}-tool`).classList.add('active');
        document.getElementById('current-tool').textContent = mode.charAt(0).toUpperCase() + mode.slice(1);
        
        this.engine.eventSystem.emit('builderToolChanged', { mode });
    }
    
    toggleGrid() {
        this.gridVisible = !this.gridVisible;
        const btn = document.getElementById('toggle-grid');
        const status = document.getElementById('grid-status');
        
        btn.classList.toggle('active', this.gridVisible);
        status.textContent = this.gridVisible ? 'On' : 'Off';
        
        this.engine.eventSystem.emit('builderGridToggled', { visible: this.gridVisible });
    }
    
    toggleSnap() {
        this.snapToGrid = !this.snapToGrid;
        const btn = document.getElementById('toggle-snap');
        const status = document.getElementById('snap-status');
        
        btn.classList.toggle('active', this.snapToGrid);
        status.textContent = this.snapToGrid ? 'On' : 'Off';
        
        this.engine.eventSystem.emit('builderSnapToggled', { enabled: this.snapToGrid });
    }
    
    updateEntityList() {
        const entityList = document.getElementById('entity-list');
        entityList.innerHTML = '';
        
        const entities = this.engine.entityManager.getAllEntities();
        
        entities.forEach(entity => {
            const item = document.createElement('div');
            item.style.cssText = `
                padding: 8px;
                margin-bottom: 4px;
                background: #333;
                border-radius: 4px;
                cursor: pointer;
                display: flex;
                justify-content: space-between;
                align-items: center;
            `;
            
            item.innerHTML = `
                <span>${entity.name}</span>
                <span style="color: #888; font-size: 12px;">${entity.id.substring(0, 6)}</span>
            `;
            
            item.addEventListener('click', () => this.selectEntity(entity));
            
            entityList.appendChild(item);
        });
    }
    
    selectEntity(entity) {
        this.selectedEntity = entity;
        this.updatePropertiesPanel();
        this.showComponentPanel();
        
        this.engine.eventSystem.emit('builderEntitySelected', { entity });
    }
    
    showComponentPanel() {
        const panel = document.getElementById('component-panel');
        panel.style.display = 'block';
        
        const componentList = document.getElementById('component-list');
        componentList.innerHTML = '';
        
        if (!this.selectedEntity) return;
        
        for (const [name, component] of this.selectedEntity.components) {
            const item = document.createElement('div');
            item.style.cssText = `
                padding: 8px;
                margin-bottom: 4px;
                background: #3a3a3a;
                border-radius: 4px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            `;
            
            item.innerHTML = `
                <span>${name}</span>
                <button class="remove-component-btn" data-component="${name}" style="background: #ff4444; color: white; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 12px;">
                    Remove
                </button>
            `;
            
            componentList.appendChild(item);
        }
        
        // Add event listeners for remove buttons
        componentList.querySelectorAll('.remove-component-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const componentName = e.target.getAttribute('data-component');
                this.removeComponent(componentName);
            });
        });
    }
    
    removeComponent(componentName) {
        if (!this.selectedEntity) return;
        
        const componentClass = this.engine.componentRegistry.getComponentClass(componentName);
        if (componentClass) {
            this.selectedEntity.removeComponent(componentClass);
            this.showComponentPanel();
            this.updatePropertiesPanel();
        }
    }
    
    updatePropertiesPanel() {
        const panel = document.getElementById('properties-panel');
        
        if (!this.selectedEntity) {
            panel.innerHTML = '<p style="color: #888;">Select an entity to edit properties</p>';
            return;
        }
        
        panel.innerHTML = `
            <div style="margin-bottom: 20px;">
                <label style="display: block; margin-bottom: 5px;">Entity Name</label>
                <input type="text" id="entity-name" value="${this.selectedEntity.name}" 
                       style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
            </div>
            
            <div style="margin-bottom: 20px;">
                <h4>Transform</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 10px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Position X</label>
                        <input type="number" id="pos-x" value="${this.selectedEntity.transform.position.x.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Position Y</label>
                        <input type="number" id="pos-y" value="${this.selectedEntity.transform.position.y.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Position Z</label>
                        <input type="number" id="pos-z" value="${this.selectedEntity.transform.position.z.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                </div>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 10px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Rotation X</label>
                        <input type="number" id="rot-x" value="${this.selectedEntity.transform.rotation.x.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Rotation Y</label>
                        <input type="number" id="rot-y" value="${this.selectedEntity.transform.rotation.y.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Rotation Z</label>
                        <input type="number" id="rot-z" value="${this.selectedEntity.transform.rotation.z.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                </div>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Scale X</label>
                        <input type="number" id="scale-x" value="${this.selectedEntity.transform.scale.x.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Scale Y</label>
                        <input type="number" id="scale-y" value="${this.selectedEntity.transform.scale.y.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-size: 12px;">Scale Z</label>
                        <input type="number" id="scale-z" value="${this.selectedEntity.transform.scale.z.toFixed(2)}" step="0.1"
                               style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    </div>
                </div>
            </div>
            
            <div>
                <h4>Tags</h4>
                <div id="tags-container" style="margin-bottom: 10px;"></div>
                <div style="display: flex; gap: 10px;">
                    <input type="text" id="new-tag" placeholder="New tag" 
                           style="flex: 1; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    <button id="add-tag-btn" style="padding: 8px 12px; background: #4444ff; color: white; border: none; border-radius: 4px; cursor: pointer;">
                        Add
                    </button>
                </div>
            </div>
        `;
        
        // Add event listeners
        document.getElementById('entity-name').addEventListener('input', (e) => {
            this.selectedEntity.name = e.target.value;
            this.updateEntityList();
        });
        
        // Transform inputs
        const transformInputs = ['pos', 'rot', 'scale'];
        const axes = ['x', 'y', 'z'];
        
        transformInputs.forEach(prefix => {
            axes.forEach(axis => {
                const input = document.getElementById(`${prefix}-${axis}`);
                if (input) {
                    input.addEventListener('input', (e) => {
                        const value = parseFloat(e.target.value) || 0;
                        
                        if (prefix === 'pos') {
                            this.selectedEntity.transform.position[axis] = value;
                        } else if (prefix === 'rot') {
                            this.selectedEntity.transform.rotation[axis] = value;
                        } else if (prefix === 'scale') {
                            this.selectedEntity.transform.scale[axis] = value;
                        }
                    });
                }
            });
        });
        
        // Tags
        this.updateTagsDisplay();
        document.getElementById('add-tag-btn').addEventListener('click', () => {
            const input = document.getElementById('new-tag');
            const tag = input.value.trim();
            if (tag) {
                this.selectedEntity.tags.add(tag);
                input.value = '';
                this.updateTagsDisplay();
            }
        });
    }
    
    updateTagsDisplay() {
        const container = document.getElementById('tags-container');
        if (!container) return;
        
        container.innerHTML = '';
        
        if (!this.selectedEntity) return;
        
        this.selectedEntity.tags.forEach(tag => {
            const tagElement = document.createElement('span');
            tagElement.style.cssText = `
                display: inline-block;
                background: #4444ff;
                color: white;
                padding: 4px 8px;
                border-radius: 12px;
                margin-right: 5px;
                margin-bottom: 5px;
                font-size: 12px;
            `;
            tagElement.textContent = tag;
            
            const removeBtn = document.createElement('button');
            removeBtn.textContent = '×';
            removeBtn.style.cssText = `
                background: none;
                border: none;
                color: white;
                cursor: pointer;
                margin-left: 5px;
                padding: 0;
            `;
            removeBtn.addEventListener('click', () => {
                this.selectedEntity.tags.delete(tag);
                this.updateTagsDisplay();
            });
            
            tagElement.appendChild(removeBtn);
            container.appendChild(tagElement);
        });
    }
    
    showAddEntityDialog() {
        const dialog = this.createDialog('Add Entity', `
            <div style="margin-bottom: 15px;">
                <label style="display: block; margin-bottom: 5px;">Entity Name</label>
                <input type="text" id="new-entity-name" value="New Entity" 
                       style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
            </div>
            
            <div style="margin-bottom: 15px;">
                <label style="display: block; margin-bottom: 5px;">Template</label>
                <select id="entity-template" style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    <option value="">None (Empty Entity)</option>
                    <option value="player">Player</option>
                    <option value="camera">Camera</option>
                    <option value="light">Light</option>
                    <option value="terrain">Terrain</option>
                </select>
            </div>
        `);
        
        dialog.querySelector('.dialog-ok').addEventListener('click', () => {
            const nameInput = document.getElementById('new-entity-name');
            const templateSelect = document.getElementById('entity-template');
            
            const entity = this.engine.createEntity(nameInput.value, templateSelect.value || null);
            this.engine.addEntity(entity);
            
            this.updateEntityList();
            this.closeDialog(dialog);
        });
    }
    
    showAddComponentDialog() {
        if (!this.selectedEntity) return;
        
        const componentTypes = Array.from(this.engine.componentRegistry.components.keys());
        
        const options = componentTypes.map(type => `<option value="${type}">${type}</option>`).join('');
        
        const dialog = this.createDialog('Add Component', `
            <div style="margin-bottom: 15px;">
                <label style="display: block; margin-bottom: 5px;">Component Type</label>
                <select id="component-type" style="width: 100%; padding: 8px; background: #333; color: white; border: 1px solid #444; border-radius: 4px;">
                    ${options}
                </select>
            </div>
        `);
        
        dialog.querySelector('.dialog-ok').addEventListener('click', () => {
            const select = document.getElementById('component-type');
            const componentClass = this.engine.componentRegistry.getComponentClass(select.value);
            
            if (componentClass) {
                this.selectedEntity.addComponent(componentClass);
                this.showComponentPanel();
                this.updatePropertiesPanel();
            }
            
            this.closeDialog(dialog);
        });
    }
    
    createDialog(title, content) {
        const dialog = document.createElement('div');
        dialog.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #252525;
            color: white;
            padding: 20px;
            border-radius: 8px;
            min-width: 300px;
            z-index: 2000;
            border: 1px solid #444;
        `;
        
        dialog.innerHTML = `
            <h3 style="margin-top: 0;">${title}</h3>
            ${content}
            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;">
                <button class="dialog-cancel" style="padding: 8px 16px; background: #666; color: white; border: none; border-radius: 4px; cursor: pointer;">
                    Cancel
                </button>
                <button class="dialog-ok" style="padding: 8px 16px; background: #4444ff; color: white; border: none; border-radius: 4px; cursor: pointer;">
                    OK
                </button>
            </div>
        `;
        
        dialog.querySelector('.dialog-cancel').addEventListener('click', () => {
            this.closeDialog(dialog);
        });
        
        document.body.appendChild(dialog);
        return dialog;
    }
    
    closeDialog(dialog) {
        if (dialog && dialog.parentNode) {
            dialog.parentNode.removeChild(dialog);
        }
    }
    
    deleteSelectedEntity() {
        if (!this.selectedEntity) return;
        
        if (confirm(`Delete entity "${this.selectedEntity.name}"?`)) {
            this.engine.removeEntity(this.selectedEntity);
            this.selectedEntity = null;
            this.updateEntityList();
            this.updatePropertiesPanel();
            document.getElementById('component-panel').style.display = 'none';
        }
    }
    
    play() {
        this.hide();
        this.engine.resume();
        this.engine.start();
    }
    
    save() {
        this.engine.saveGame();
    }
}

// Additional Component Types

// Light Component
class LightComponent extends Component {
    init() {
        this.light = null;
        this.type = this.properties.type || 'directional';
        this.color = this.properties.color || 0xffffff;
        this.intensity = this.properties.intensity || 1;
        this.distance = this.properties.distance || 0;
        this.angle = this.properties.angle || Math.PI / 3;
        this.penumbra = this.properties.penumbra || 0;
        this.decay = this.properties.decay || 1;
        this.castShadow = this.properties.castShadow || true;
        
        this.createLight();
    }
    
    createLight() {
        // Remove existing light
        if (this.light) {
            this.entity.transform.remove(this.light);
        }
        
        // Create new light based on type
        switch (this.type) {
            case 'directional':
                this.light = new THREE.DirectionalLight(this.color, this.intensity);
                this.light.position.set(5, 5, 5);
                this.light.castShadow = this.castShadow;
                break;
            case 'point':
                this.light = new THREE.PointLight(this.color, this.intensity, this.distance, this.decay);
                this.light.castShadow = this.castShadow;
                break;
            case 'spot':
                this.light = new THREE.SpotLight(this.color, this.intensity, this.distance, this.angle, this.penumbra, this.decay);
                this.light.castShadow = this.castShadow;
                break;
            case 'ambient':
                this.light = new THREE.AmbientLight(this.color, this.intensity);
                break;
            default:
                this.light = new THREE.DirectionalLight(this.color, this.intensity);
        }
        
        // Add to entity
        this.entity.transform.add(this.light);
    }
    
    setColor(color) {
        this.color = color;
        if (this.light) {
            this.light.color.set(color);
        }
    }
    
    setIntensity(intensity) {
        this.intensity = intensity;
        if (this.light) {
            this.light.intensity = intensity;
        }
    }
    
    destroy() {
        if (this.light) {
            this.entity.transform.remove(this.light);
            this.light = null;
        }
    }
    
    serialize() {
        return {
            ...super.serialize(),
            type: this.type,
            color: this.color,
            intensity: this.intensity,
            distance: this.distance,
            angle: this.angle,
            penumbra: this.penumbra,
            decay: this.decay,
            castShadow: this.castShadow
        };
    }
}

// Audio Component
class AudioComponent extends Component {
    init() {
        this.sound = null;
        this.audio = null;
        this.volume = this.properties.volume || 1;
        this.loop = this.properties.loop || false;
        this.autoplay = this.properties.autoplay || false;
        this.url = this.properties.url || null;
        
        if (this.url) {
            this.loadSound();
        }
    }
    
    async loadSound() {
        try {
            const audioBuffer = await this.engine.audioSystem.loadSound(this.url, this.url);
            
            // Create Three.js audio object
            if (this.engine.audioSystem.listener) {
                this.audio = new THREE.Audio(this.engine.audioSystem.listener);
                this.audio.setBuffer(audioBuffer);
                this.audio.setVolume(this.volume);
                this.audio.setLoop(this.loop);
                
                // Add to entity
                this.entity.transform.add(this.audio);
                
                if (this.autoplay) {
                    this.play();
                }
            }
        } catch (error) {
            console.error("Failed to load audio:", error);
        }
    }
    
    play() {
        if (this.audio && !this.audio.isPlaying) {
            this.audio.play();
        }
    }
    
    stop() {
        if (this.audio && this.audio.isPlaying) {
            this.audio.stop();
        }
    }
    
    setVolume(volume) {
        this.volume = volume;
        if (this.audio) {
            this.audio.setVolume(volume);
        }
    }
    
    setLoop(loop) {
        this.loop = loop;
        if (this.audio) {
            this.audio.setLoop(loop);
        }
    }
    
    destroy() {
        if (this.audio) {
            this.stop();
            this.entity.transform.remove(this.audio);
            this.audio = null;
        }
    }
    
    serialize() {
        return {
            ...super.serialize(),
            url: this.url,
            volume: this.volume,
            loop: this.loop,
            autoplay: this.autoplay
        };
    }
}

// Particle Component
class ParticleComponent extends Component {
    init() {
        this.particleSystem = null;
        this.count = this.properties.count || 1000;
        this.size = this.properties.size || 0.1;
        this.color = this.properties.color || 0xffffff;
        this.velocity = this.properties.velocity || new THREE.Vector3(0, 1, 0);
        this.spread = this.properties.spread || 1;
        this.lifetime = this.properties.lifetime || 2;
        this.emissionRate = this.properties.emissionRate || 100;
        
        this.createParticleSystem();
    }
    
    createParticleSystem() {
        // Remove existing system
        if (this.particleSystem) {
            this.entity.transform.remove(this.particleSystem);
        }
        
        // Create particle geometry
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(this.count * 3);
        const colors = new Float32Array(this.count * 3);
        const sizes = new Float32Array(this.count);
        
        // Initialize particles
        for (let i = 0; i < this.count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * this.spread;
            positions[i * 3 + 1] = (Math.random() - 0.5) * this.spread;
            positions[i * 3 + 2] = (Math.random() - 0.5) * this.spread;
            
            colors[i * 3] = Math.random();
            colors[i * 3 + 1] = Math.random();
            colors[i * 3 + 2] = Math.random();
            
            sizes[i] = this.size;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        
        // Create material
        const material = new THREE.PointsMaterial({
            size: this.size,
            vertexColors: true,
            transparent: true
        });
        
        // Create particle system
        this.particleSystem = new THREE.Points(geometry, material);
        this.entity.transform.add(this.particleSystem);
    }
    
    update(deltaTime) {
        if (!this.particleSystem) return;
        
        const positions = this.particleSystem.geometry.attributes.position.array;
        
        for (let i = 0; i < this.count; i++) {
            // Update particle position
            positions[i * 3] += this.velocity.x * deltaTime + (Math.random() - 0.5) * 0.1;
            positions[i * 3 + 1] += this.velocity.y * deltaTime + (Math.random() - 0.5) * 0.1;
            positions[i * 3 + 2] += this.velocity.z * deltaTime + (Math.random() - 0.5) * 0.1;
            
            // Reset particles that go too far
            if (positions[i * 3 + 1] > 5) {
                positions[i * 3] = (Math.random() - 0.5) * this.spread;
                positions[i * 3 + 1] = -5;
                positions[i * 3 + 2] = (Math.random() - 0.5) * this.spread;
            }
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
    }
    
    setColor(color) {
        this.color = color;
        if (this.particleSystem) {
            this.particleSystem.material.color.set(color);
        }
    }
    
    setSize(size) {
        this.size = size;
        if (this.particleSystem) {
            this.particleSystem.material.size = size;
        }
    }
    
    destroy() {
        if (this.particleSystem) {
            this.entity.transform.remove(this.particleSystem);
            this.particleSystem.geometry.dispose();
            this.particleSystem.material.dispose();
            this.particleSystem = null;
        }
    }
    
    serialize() {
        return {
            ...super.serialize(),
            count: this.count,
            size: this.size,
            color: this.color,
            velocity: { x: this.velocity.x, y: this.velocity.y, z: this.velocity.z },
            spread: this.spread,
            lifetime: this.lifetime,
            emissionRate: this.emissionRate
        };
    }
}

// Prefab System for reusable entity templates
class PrefabManager {
    constructor(engine) {
        this.engine = engine;
        this.prefabs = new Map();
        this.loadDefaultPrefabs();
    }
    
    loadDefaultPrefabs() {
        // Player prefab
        this.prefabs.set('player', {
            components: [
                {
                    type: 'RenderComponent',
                    properties: {
                        model: 'default_player_model'
                    }
                },
                {
                    type: 'MovementComponent',
                    properties: {
                        speed: 5,
                        rotationSpeed: 2,
                        gravityEnabled: true
                    }
                },
                {
                    type: 'PhysicsComponent',
                    properties: {
                        mass: 1,
                        shape: 'capsule'
                    }
                }
            ],
            tags: ['player', 'controllable']
        });
        
        // Camera prefab
        this.prefabs.set('camera', {
            components: [
                {
                    type: 'CameraComponent',
                    properties: {
                        isMainCamera: true
                    }
                }
            ],
            tags: ['camera', 'main']
        });
        
        // Light prefab
        this.prefabs.set('light', {
            components: [
                {
                    type: 'LightComponent',
                    properties: {
                        type: 'directional',
                        intensity: 0.8,
                        castShadow: true
                    }
                }
            ],
            tags: ['light']
        });
    }
    
    createPrefab(name, entity) {
        this.prefabs.set(name, {
            components: [],
            tags: Array.from(entity.tags)
        });
        
        // Extract component data
        for (const [componentName, component] of entity.components) {
            if (component.serialize) {
                this.prefabs.get(name).components.push({
                    type: componentName,
                    properties: component.properties,
                    data: component.serialize()
                });
            }
        }
    }
    
    instantiate(prefabName, position = null, rotation = null) {
        const prefab = this.prefabs.get(prefabName);
        if (!prefab) {
            console.error(`Prefab not found: ${prefabName}`);
            return null;
        }
        
        const entity = this.engine.createEntity(prefabName);
        
        // Apply prefab components
        for (const compData of prefab.components) {
            const componentClass = this.engine.componentRegistry.getComponentClass(compData.type);
            if (componentClass) {
                const component = entity.addComponent(componentClass, compData.properties || {});
                if (compData.data && component.deserialize) {
                    component.deserialize(compData.data);
                }
            }
        }
        
        // Apply tags
        prefab.tags.forEach(tag => entity.tags.add(tag));
        
        // Set position and rotation if provided
        if (position) {
            entity.transform.position.copy(position);
        }
        if (rotation) {
            entity.transform.rotation.copy(rotation);
        }
        
        this.engine.addEntity(entity);
        return entity;
    }
}

// Utility functions for game creation
const HexGame = {
    // Quick start functions for non-coders
    createSimpleGame: function(canvasId, options = {}) {
        const engine = new HexGameEngine(canvasId, options);
        
        // Add a simple start button
        const startButton = document.createElement('button');
        startButton.textContent = 'Start Game';
        startButton.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            padding: 20px 40px;
            font-size: 24px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            z-index: 100;
        `;
        
        startButton.addEventListener('click', () => {
            startButton.remove();
            engine.start();
        });
        
        document.body.appendChild(startButton);
        
        return engine;
    },
    
    // Template scenes
    createPlatformerScene: function(engine) {
        // Create ground
        const ground = engine.createEntity('Ground');
        const groundRender = ground.addComponent(RenderComponent, {
            geometry: new THREE.BoxGeometry(50, 1, 50),
            material: new THREE.MeshStandardMaterial({ color: 0x808080 })
        });
        ground.transform.position.y = -0.5;
        engine.addEntity(ground);
        
        // Create player
        const player = engine.createEntity('Player');
        player.addComponent(RenderComponent, {
            geometry: new THREE.CapsuleGeometry(0.5, 1, 4, 8),
            material: new THREE.MeshStandardMaterial({ color: 0x4444ff })
        });
        player.addComponent(MovementComponent, {
            speed: 5,
            rotationSpeed: 2,
            gravityEnabled: true
        });
        player.addComponent(PhysicsComponent, {
            mass: 1,
            shape: 'capsule',
            size: new THREE.Vector3(0.5, 1, 0.5)
        });
        player.transform.position.y = 2;
        engine.addEntity(player);
        
        // Create camera
        const camera = engine.createEntity('Camera');
        const cameraComp = camera.addComponent(CameraComponent, {
            isMainCamera: true
        });
        cameraComp.setFollowTarget(player.transform, new THREE.Vector3(0, 5, 10));
        engine.addEntity(camera);
        
        // Create some platforms
        for (let i = 0; i < 5; i++) {
            const platform = engine.createEntity(`Platform_${i}`);
            platform.addComponent(RenderComponent, {
                geometry: new THREE.BoxGeometry(5, 0.5, 5),
                material: new THREE.MeshStandardMaterial({ color: 0x44aa44 })
            });
            platform.transform.position.set(
                Math.random() * 20 - 10,
                i * 2,
                Math.random() * 20 - 10
            );
            platform.addComponent(PhysicsComponent, {
                mass: 0 // Static
            });
            engine.addEntity(platform);
        }
        
        // Add lighting
        const light = engine.createEntity('MainLight');
        light.addComponent(LightComponent, {
            type: 'directional',
            intensity: 0.8,
            castShadow: true
        });
        light.transform.position.set(10, 10, 5);
        engine.addEntity(light);
    },
    
    createRacingScene: function(engine) {
        // Create track
        const track = engine.createEntity('Track');
        const trackRender = track.addComponent(RenderComponent, {
            geometry: new THREE.RingGeometry(5, 10, 32),
            material: new THREE.MeshStandardMaterial({ color: 0x444444, side: THREE.DoubleSide })
        });
        track.transform.rotation.x = -Math.PI / 2;
        track.addComponent(PhysicsComponent, {
            mass: 0,
            shape: 'cylinder'
        });
        engine.addEntity(track);
        
        // Create player vehicle
        const vehicle = engine.createEntity('Vehicle');
        vehicle.addComponent(RenderComponent, {
            geometry: new THREE.BoxGeometry(2, 0.5, 4),
            material: new THREE.MeshStandardMaterial({ color: 0xff4444 })
        });
        vehicle.addComponent(MovementComponent, {
            speed: 10,
            rotationSpeed: 3
        });
        vehicle.addComponent(PhysicsComponent, {
            mass: 1
        });
        vehicle.transform.position.y = 1;
        engine.addEntity(vehicle);
        
        // Create camera
        const camera = engine.createEntity('Camera');
        const cameraComp = camera.addComponent(CameraComponent, {
            isMainCamera: true
        });
        cameraComp.setFollowTarget(vehicle.transform, new THREE.Vector3(0, 5, 10));
        cameraComp.setLookAtTarget(vehicle.transform);
        engine.addEntity(camera);
    },
    
    // Helper functions
    loadAssets: async function(engine, assetList) {
        return await engine.loadAssets(assetList);
    },
    
    createEntity: function(engine, name, components = []) {
        const entity = engine.createEntity(name);
        
        components.forEach(comp => {
            entity.addComponent(comp.type, comp.properties || {});
        });
        
        engine.addEntity(entity);
        return entity;
    },
    
    // Visual builder access
    openBuilder: function(engine) {
        engine.enableBuilderMode();
    }
};

// Example Usage and Documentation
document.addEventListener('DOMContentLoaded', function() {
    // Check if we should auto-start a demo
    if (window.location.hash === '#demo') {
        startDemo();
    }
});

function startDemo() {
    // Create engine instance
    const engine = new HexGameEngine('game-canvas', {
        debug: true,
        enablePhysics: true
    });
    
    // Initialize engine
    engine.initialize().then(() => {
        // Create a simple demo scene
        HexGame.createPlatformerScene(engine);
        
        // Setup input for player movement
        engine.inputManager.mapAction('jump', 'Space');
        engine.inputManager.mapAxis('horizontal', 'KeyD', 'KeyA', 0);
        engine.inputManager.mapAxis('vertical', 'KeyW', 'KeyS', 1);
        
        // Add update loop for player input
        engine.on('update', () => {
            const player = engine.findEntity('Player');
            if (player) {
                const movement = player.getComponent(MovementComponent);
                if (movement) {
                    movement.move(
                        engine.inputManager.getAxis('vertical'),
                        engine.inputManager.getAxis('horizontal')
                    );
                    
                    if (engine.inputManager.getAction('jump')) {
                        movement.jump();
                    }
                }
            }
        });
        
        // Add builder button
        const builderBtn = document.createElement('button');
        builderBtn.textContent = 'Open Builder';
        builderBtn.style.cssText = `
            position: absolute;
            top: 10px;
            right: 10px;
            padding: 10px 20px;
            background: #4444ff;
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            z-index: 100;
        `;
        builderBtn.addEventListener('click', () => engine.enableBuilderMode());
        document.body.appendChild(builderBtn);
        
        // Start engine
        engine.start();
        
        // Expose engine globally for debugging
        window.engine = engine;
    });
}

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        HexGameEngine,
        HexGame,
        Entity,
        Component,
        TransformComponent,
        RenderComponent,
        MovementComponent,
        PhysicsComponent,
        CameraComponent,
        LightComponent,
        ScriptComponent,
        AudioComponent,
        ParticleComponent
    };
} else {
    // Expose globally for browser usage
    window.HexGameEngine = HexGameEngine;
    window.HexGame = HexGame;
}