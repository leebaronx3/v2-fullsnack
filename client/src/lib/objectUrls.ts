import { useEffect, useMemo } from 'react';

/** Addresses for showing files that were picked but not uploaded yet. Pass the same array while it is unchanged. */
export function useObjectUrls(files: File[]): string[] {
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(
    () => () => {
      for (const url of urls) URL.revokeObjectURL(url);
    },
    [urls],
  );
  return urls;
}
