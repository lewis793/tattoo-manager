import { useEffect, useState } from 'react';

export const MAX_PHOTOS = 6;

export default function PhotoPicker({ files, onChange }: { files: File[]; onChange: (f: File[]) => void }) {
  const [previews, setPreviews] = useState<string[]>([]);
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach(URL.revokeObjectURL);
  }, [files]);

  return (
    <div>
      <label className="photo-drop">
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'));
            onChange([...files, ...picked].slice(0, MAX_PHOTOS));
            e.target.value = '';
          }}
        />
        <span>＋ Add photos</span>
        <small>References, the placement area, or anything to cover up. Up to {MAX_PHOTOS}.</small>
      </label>
      {files.length > 0 && (
        <div className="thumbs">
          {previews.map((src, i) => (
            <div className="thumb" key={src}>
              <img src={src} alt="" />
              <button type="button" aria-label="Remove photo" onClick={() => onChange(files.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
