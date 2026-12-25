let answer: boolean | undefined;

/** Whether this browser can draw the 3D scenes. Without it, everything still works with flat bags. */
export function canDraw3D(): boolean {
  if (answer === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      answer = Boolean(gl);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      answer = false;
    }
  }
  return answer;
}
