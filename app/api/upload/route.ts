import fs from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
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

    const origFilename = path.basename(file.name);
    const ext = path.extname(origFilename).toLowerCase() || '.png';
    const filename = itemId
      ? `${itemId.replace(/[^a-zA-Z0-9_-]/g, '')}${ext}`
      : origFilename;

    const folder = uploadType === 'dish' ? 'dish_img' : 'ingredient_img';
    const targetDir = path.join(process.cwd(), 'public', folder);
    await fs.mkdir(targetDir, { recursive: true });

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
