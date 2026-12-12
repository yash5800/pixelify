declare module 'blobshape' {
  export interface BlobShapeOptions {
    size?: number;
    growth?: number;
    edges?: number;
    seed?: number | null;
  }

  export interface BlobShapeResult {
    path: string;
    seedValue: number;
  }

  export default function blobshape(options?: BlobShapeOptions): BlobShapeResult;
}
