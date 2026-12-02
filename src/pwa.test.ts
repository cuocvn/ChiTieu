import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  // PNG signature + IHDR chunk starts at byte 16
  expect(buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe('PWA manifest, icons & config baseline', () => {
  it('public/manifest.json đáp ứng tiêu chuẩn cài đặt PWA standalone', () => {
    const raw = readFileSync(path.join(ROOT, 'public', 'manifest.json'), 'utf8');
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      start_url: string;
      display: string;
      theme_color: string;
      background_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
      shortcuts?: Array<{ name: string; url: string }>;
    };

    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name).toBeTruthy();
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.shortcuts?.[0]?.url).toBe('/?quickAdd=1');
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);

    const icon192 = manifest.icons.find((i) => i.sizes === '192x192');
    const icon512 = manifest.icons.find((i) => i.sizes === '512x512' && i.purpose === 'any');
    const iconMaskable = manifest.icons.find(
      (i) => i.sizes === '512x512' && i.purpose === 'maskable',
    );

    expect(icon192?.type).toBe('image/png');
    expect(icon512?.type).toBe('image/png');
    expect(iconMaskable?.type).toBe('image/png');

    expect(readPngDimensions(path.join(ROOT, 'public', icon192!.src))).toEqual({
      width: 192,
      height: 192,
    });
    expect(readPngDimensions(path.join(ROOT, 'public', icon512!.src))).toEqual({
      width: 512,
      height: 512,
    });
    expect(readPngDimensions(path.join(ROOT, 'public', iconMaskable!.src))).toEqual({
      width: 512,
      height: 512,
    });
  });

  it('index.html khai báo viewport, viewport-fit=cover, theme-color, manifest và apple-touch-icon', () => {
    const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('<meta name="viewport"');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('<meta name="theme-color"');
    expect(html).toContain('<link rel="manifest" href="/manifest.json"');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"');
    expect(readPngDimensions(path.join(ROOT, 'public', 'icons', 'apple-touch-icon.png'))).toEqual({
      width: 180,
      height: 180,
    });
  });

  it('vite.config.ts cấu hình VitePWA và không cache Firestore requests', () => {
    const viteCfg = readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain('VitePWA(');
    expect(viteCfg).toContain('firestore\\.googleapis\\.com');
    expect(viteCfg).toContain("handler: 'NetworkOnly'");
    expect(viteCfg).toContain('navigateFallbackDenylist');
  });
});
