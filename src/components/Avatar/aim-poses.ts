// The avatar's four "aiming" poses: pictures of him with his camera tilted up
// or down. Avatar.tsx puts the pictures on the page; avatar-camera.ts (in
// src/components/SpaceSimulation/) chooses which one to show.
//
// The pictures themselves are made by scripts/avatar-aim.mjs, which has its
// own copy of the names and camera angles. Change both together.

export type AimPose = {
  name: string; // Also the picture's file name: public/avatar-aim/<name>.webp
  cameraDegrees: number; // How far the camera is tilted in the picture. Above zero aims up.
  headDegrees: number; // How far his head is tipped in the picture: 0.3 of the camera's tilt.
};

// Listed from aiming highest to aiming lowest.
export const AIM_POSES: AimPose[] = [
  { name: "up-2", cameraDegrees: 20, headDegrees: 6 },
  { name: "up-1", cameraDegrees: 10, headDegrees: 3 },
  { name: "down-1", cameraDegrees: -10, headDegrees: -3 },
  { name: "down-2", cameraDegrees: -20, headDegrees: -6 },
];
