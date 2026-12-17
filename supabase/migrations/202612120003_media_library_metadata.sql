alter table public.media_assets
  add column if not exists title text not null default '';

insert into public.media_assets (
  imagekit_file_id, imagekit_file_path, url, title, alt_text,
  filename, size, mime_type, width, height, created_at
)
select
  image.imagekit_file_id, null, image.image_url,
  coalesce(nullif(image.caption, ''), 'Prompt image'), image.alt_text,
  null, image.file_size, image.mime_type, image.width, image.height, image.created_at
from public.prompt_images as image
where image.imagekit_file_id is not null
on conflict (imagekit_file_id) do nothing;

insert into public.media_assets (
  imagekit_file_id, imagekit_file_path, url, title, alt_text,
  filename, size, mime_type, width, height, created_at
)
select
  post.featured_imagekit_file_id, null, post.featured_image_url,
  post.title, coalesce(post.featured_image_alt, ''),
  null, null, null, null, null, post.created_at
from public.blog_posts as post
where post.featured_imagekit_file_id is not null
  and post.featured_image_url is not null
on conflict (imagekit_file_id) do nothing;

insert into public.media_assets (
  imagekit_file_id, imagekit_file_path, url, title, alt_text,
  filename, size, mime_type, width, height, created_at
)
select
  collection.cover_imagekit_file_id, null, collection.cover_image_url,
  collection.title, coalesce(collection.cover_alt, ''),
  null, null, null, null, null, collection.created_at
from public.collections as collection
where collection.cover_imagekit_file_id is not null
  and collection.cover_image_url is not null
on conflict (imagekit_file_id) do nothing;

insert into public.media_assets (
  imagekit_file_id, imagekit_file_path, url, title, alt_text,
  filename, size, mime_type, width, height, created_at
)
select
  review.photo_imagekit_file_id, null, review.photo_url,
  review.display_name || ' review photo', '',
  null, null, null, null, null, review.created_at
from public.reviews as review
where review.photo_imagekit_file_id is not null
  and review.photo_url is not null
on conflict (imagekit_file_id) do nothing;
