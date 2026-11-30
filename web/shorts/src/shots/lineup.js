// Cast lineup: a quick visual check of every character model (npm run shorts -> ?short=lineup).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import playgroundUrl from '../../../src/scenes/playground.glb?url';

const models = import.meta.glob('../../../src/models/{kai,leo,mia,kid1,kid2,kid3}.glb', { query: '?url', import: 'default', eager: true });

export default {
  name: 'lineup',
  duration: 1,
  fps: 30,
  stage: { sunDir: new THREE.Vector3(0.62, 0.72, 0.5) },
  async setup(stage) {
    const { scene, camera } = stage;
    const gltf = new GLTFLoader();
    const set = await gltf.loadAsync(playgroundUrl);
    set.scene.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !/Plaza|Lawn/.test(o.name); } });
    scene.add(set.scene);
    const order = ['kai', 'leo', 'mia', 'kid1', 'kid2', 'kid3'];
    const urls = Object.fromEntries(Object.entries(models).map(([p, u]) => [p.split('/').pop().replace('.glb', ''), u]));
    for (const [i, name] of order.entries()) {
      const g = (await gltf.loadAsync(urls[name])).scene;
      g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      g.position.set((i - 2.5) * 2.6, 0, i % 2 ? -1.2 : 0);
      if (name === 'mia') g.scale.setScalar(0.82);
      scene.add(g);
    }
    return () => {
      camera.position.set(0, 3.4, 15);
      camera.lookAt(0, 2.9, 0);
      camera.fov = 50;
      camera.aspect = 1080 / 1920;
      camera.updateProjectionMatrix();
      stage.bokeh.uniforms.focus.value = 15;
    };
  },
};
