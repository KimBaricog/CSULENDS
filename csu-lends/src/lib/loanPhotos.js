import { supabase } from "./supabase";
import { prepareChatImage } from "./chat";

// Condition and problem-report photos for a loan. They are private: only the
// borrower, the lender and admins can open them (see safe_handover.sql).
export const LOAN_PHOTOS_BUCKET = "loan-photos";

// Shrinks each photo, removes hidden data such as GPS, and uploads it to
// loan-photos/<requestId>/<folder>/... Returns the storage paths.
// If one upload fails, the ones already uploaded are removed and it throws.
export async function uploadLoanPhotos(requestId, files, folder) {
  const paths = [];
  try {
    for (const file of files) {
      const prepared = await prepareChatImage(file);
      const path = `${requestId}/${folder}/${crypto.randomUUID()}.${prepared.ext}`;
      const { error } = await supabase.storage
        .from(LOAN_PHOTOS_BUCKET)
        .upload(path, prepared.blob, {
          contentType: prepared.type,
          upsert: false,
        });
      if (error) throw new Error("A photo could not be uploaded. Please try again.");
      paths.push(path);
    }
    return paths;
  } catch (error) {
    await removeLoanPhotos(paths);
    throw error;
  }
}

export async function removeLoanPhotos(paths) {
  if (!paths.length) return;
  await supabase.storage.from(LOAN_PHOTOS_BUCKET).remove(paths).catch(() => {});
}
