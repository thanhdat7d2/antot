import fs from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';
import { isDevDatabaseWritable } from '@/lib/storage';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

export async function POST(request: Request) {
  if (!isDevDatabaseWritable()) {
    return NextResponse.json(
      { status: 'error', message: 'Uploading to official database is only available in developer mode.' },
      { status: 403 }
    );
  }
  try {
    const uploadType = request.headers.get('x-upload-type') || 'dish';
    const itemId = request.headers.get('x-item-id');
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { status: 'error', message: 'No file found in upload' },
        { status: 400 }
      );
    }

    const origFilename = path.basename(file.name || 'pasted-image.png');
    const extFromName = path.extname(origFilename).toLowerCase();
    const ext = extFromName || MIME_TO_EXT[file.type] || '.png';

    const safeItemId = itemId ? itemId.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const filename = safeItemId ? `${safeItemId}${ext}` : origFilename;

    const folder =
      uploadType === 'dish'
        ? 'dish_img'
        : uploadType === 'meal'
          ? 'meal_img'
          : 'ingredient_img';
    const targetDir = path.join(process.cwd(), 'public', folder);
    await fs.mkdir(targetDir, { recursive: true });

    // Remove older image variants for the same itemId if extension changed
    if (safeItemId) {
      const possibleExts = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'];
      await Promise.all(
        possibleExts
          .filter((e) => e !== ext)
          .map((e) => fs.unlink(path.join(targetDir, `${safeItemId}${e}`)).catch(() => {}))
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(targetDir, filename), buffer);

    return NextResponse.json({
      status: 'success',
      img_path: `${folder}/${filename}`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    return NextResponse.json({ status: 'error', message }, { status: 500 });
  }
}
