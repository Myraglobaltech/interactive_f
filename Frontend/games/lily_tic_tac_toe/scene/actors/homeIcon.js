import { Mesh, MeshStandardMaterial, Shape, ExtrudeGeometry } from 'three';

/** Little ivory house that stands on the corner pad. */
export function homeIcon() {
  const s = new Shape();
  s.moveTo(-0.52, 0.02);
  s.lineTo(0, 0.52);
  s.lineTo(0.52, 0.02);
  s.lineTo(0.36, 0.02);
  s.lineTo(0.36, -0.44);
  s.lineTo(0.11, -0.44);
  s.lineTo(0.11, -0.12);
  s.lineTo(-0.11, -0.12);
  s.lineTo(-0.11, -0.44);
  s.lineTo(-0.36, -0.44);
  s.lineTo(-0.36, 0.02);
  s.closePath();
  const geometry = new ExtrudeGeometry(s, {
    depth: 0.06, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3,
  });
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ color: '#fff1cf', roughness: 0.5 }));
  mesh.position.z = 0.1;
  mesh.castShadow = true;
  return mesh;
}
