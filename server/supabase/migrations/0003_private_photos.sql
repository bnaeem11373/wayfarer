-- Photos are private. The app asks for links that work for a day; only the owner and accepted friends can get one.
create policy "friends open trip photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'trip-photos'
  and storage.allow_any_operation(array['object.sign', 'object.sign_many'])
  and exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and (
        (f.requester = (select auth.uid()) and f.addressee::text = (storage.foldername(objects.name))[1])
        or (f.addressee = (select auth.uid()) and f.requester::text = (storage.foldername(objects.name))[1])
      )
  )
);
-- Photos only, 3 MB at most, and no open links.
update storage.buckets
set file_size_limit = 3145728, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'], public = false
where id = 'trip-photos';
