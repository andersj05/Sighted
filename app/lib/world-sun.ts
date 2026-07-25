import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  Map as MapLibreMap,
} from "maplibre-gl";
import { MercatorCoordinate } from "maplibre-gl";

export const SUN_LAYER_ID = "world-space-sun";
export const SUN_ANCHOR = {
  longitude: -73.9855,
  latitude: 40.758,
} as const;

const SUN_DISTANCE_METERS = 1_100;
const METERS_PER_LATITUDE_DEGREE = 111_320;

export type WorldSunPosition = {
  longitude: number;
  latitude: number;
  altitude: number;
  visible: boolean;
};

export const getWorldSunPosition = (
  azimuth: number,
  elevation: number,
  distanceMeters = SUN_DISTANCE_METERS,
): WorldSunPosition => {
  const azimuthRadians = (azimuth * Math.PI) / 180;
  const elevationRadians = (elevation * Math.PI) / 180;
  const horizontalDistance = Math.cos(elevationRadians) * distanceMeters;
  const east = Math.sin(azimuthRadians) * horizontalDistance;
  const north = Math.cos(azimuthRadians) * horizontalDistance;

  return {
    longitude:
      SUN_ANCHOR.longitude +
      east /
        (METERS_PER_LATITUDE_DEGREE *
          Math.cos((SUN_ANCHOR.latitude * Math.PI) / 180)),
    latitude:
      SUN_ANCHOR.latitude + north / METERS_PER_LATITUDE_DEGREE,
    altitude: Math.sin(elevationRadians) * distanceMeters,
    visible: elevation > -2,
  };
};

const VERTEX_SHADER = `#version 300 es
in vec2 a_corner;
uniform mat4 u_matrix;
uniform vec3 u_world_position;
uniform vec2 u_viewport;
uniform float u_size;
out vec2 v_position;

void main() {
  vec4 clip = u_matrix * vec4(u_world_position, 1.0);
  vec2 pixelOffset = a_corner * u_size * 2.0 / u_viewport;
  gl_Position = clip + vec4(pixelOffset * clip.w, 0.0, 0.0);
  v_position = a_corner;
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_position;
uniform vec3 u_color;
out vec4 fragColor;

void main() {
  float radius = length(v_position);
  float angle = atan(v_position.y, v_position.x);
  float halo = (1.0 - smoothstep(0.28, 1.0, radius)) * 0.34;
  float disc = 1.0 - smoothstep(0.18, 0.27, radius);
  float rays = pow(max(0.0, cos(angle * 12.0)), 18.0)
    * (1.0 - smoothstep(0.25, 0.92, radius))
    * smoothstep(0.2, 0.42, radius)
    * 0.22;
  float alpha = max(disc, halo + rays);
  if (alpha < 0.01) discard;
  vec3 core = mix(u_color, vec3(1.0), disc * 0.82);
  fragColor = vec4(core * alpha, alpha);
}`;

const compileShader = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
) => {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Unable to allocate world-sun shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) ?? "Unknown shader error";
    gl.deleteShader(shader);
    throw new Error(`Unable to compile world-sun shader: ${message}`);
  }
  return shader;
};

const colorToRgb = (color: string): [number, number, number] => {
  const normalized = color.replace("#", "");
  const value =
    normalized.length === 3
      ? normalized
          .split("")
          .map((character) => `${character}${character}`)
          .join("")
      : normalized;
  const numeric = Number.parseInt(value, 16);
  return [
    ((numeric >> 16) & 255) / 255,
    ((numeric >> 8) & 255) / 255,
    (numeric & 255) / 255,
  ];
};

export class WorldSunLayer implements CustomLayerInterface {
  readonly id = SUN_LAYER_ID;
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map: MapLibreMap | null = null;
  private program: WebGLProgram | null = null;
  private vertexBuffer: WebGLBuffer | null = null;
  private vertexArray: WebGLVertexArrayObject | null = null;
  private position = getWorldSunPosition(180, 20);
  private color: [number, number, number] = colorToRgb("#fff0c3");

  onAdd(map: MapLibreMap, gl: WebGL2RenderingContext) {
    this.map = map;
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragmentShader = compileShader(
      gl,
      gl.FRAGMENT_SHADER,
      FRAGMENT_SHADER,
    );
    const program = gl.createProgram();
    if (!program) throw new Error("Unable to allocate world-sun program.");
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program) ?? "Unknown link error";
      gl.deleteProgram(program);
      throw new Error(`Unable to link world-sun program: ${message}`);
    }

    const vertexBuffer = gl.createBuffer();
    const vertexArray = gl.createVertexArray();
    if (!vertexBuffer || !vertexArray) {
      throw new Error("Unable to allocate world-sun geometry.");
    }
    gl.bindVertexArray(vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const cornerLocation = gl.getAttribLocation(program, "a_corner");
    gl.enableVertexAttribArray(cornerLocation);
    gl.vertexAttribPointer(cornerLocation, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.program = program;
    this.vertexBuffer = vertexBuffer;
    this.vertexArray = vertexArray;
  }

  setSolarPosition(azimuth: number, elevation: number, color: string) {
    this.position = getWorldSunPosition(azimuth, elevation);
    this.color = colorToRgb(color);
    this.map?.triggerRepaint();
  }

  render(gl: WebGL2RenderingContext, options: CustomRenderMethodInput) {
    if (
      !this.program ||
      !this.vertexArray ||
      !this.position.visible ||
      this.position.altitude < 0
    ) {
      return;
    }
    const coordinate = MercatorCoordinate.fromLngLat(
      [this.position.longitude, this.position.latitude],
      this.position.altitude,
    );
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vertexArray);
    gl.uniformMatrix4fv(
      gl.getUniformLocation(this.program, "u_matrix"),
      false,
      options.modelViewProjectionMatrix,
    );
    gl.uniform3f(
      gl.getUniformLocation(this.program, "u_world_position"),
      coordinate.x,
      coordinate.y,
      coordinate.z,
    );
    gl.uniform2f(
      gl.getUniformLocation(this.program, "u_viewport"),
      gl.drawingBufferWidth,
      gl.drawingBufferHeight,
    );
    gl.uniform1f(
      gl.getUniformLocation(this.program, "u_size"),
      72 * Math.min(window.devicePixelRatio, 1.5),
    );
    gl.uniform3f(
      gl.getUniformLocation(this.program, "u_color"),
      this.color[0],
      this.color[1],
      this.color[2],
    );
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }

  onRemove(_map: MapLibreMap, gl: WebGL2RenderingContext) {
    if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
    if (this.vertexArray) gl.deleteVertexArray(this.vertexArray);
    if (this.program) gl.deleteProgram(this.program);
    this.map = null;
    this.program = null;
    this.vertexBuffer = null;
    this.vertexArray = null;
  }
}
