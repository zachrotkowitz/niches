import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';

import { BookmarkIcon, LockIcon } from '@/components/icons';
import { useSwipeBlocked } from '@/components/niche-swipe';
import { useSavePost } from '@/components/save';
import { Avatar, MediaPlaceholder } from '@/components/primitives';
import { Scrim } from '@/components/scrim';
import { useSurface } from '@/components/surface';
import { hasAccess, useNiches, useStore } from '@/lib/store';
import { CARD_SHADOW, colors, fonts } from '@/lib/theme';
import type { Post, PreviewShape } from '@/lib/types';

// Varied tile heights give the Pinterest-style rhythm. Stable per post.
const HEIGHTS = [230, 170, 250, 190, 210, 240, 180, 200];
const SHAPES: Record<PreviewShape, number> = { tall: 250, square: 172, short: 130 };
const TEXT_TILE = 150;
/** Width of the niche-color border on mixed-niche grids (Discover, Saved). */
export const NICHE_BORDER = 3;

export function tileHeight(post: Post): number {
  if (post.previewShape) return SHAPES[post.previewShape];
  if (post.kind === 'text') return TEXT_TILE;
  let h = 0;
  for (let i = 0; i < post.id.length; i++) h = (h * 31 + post.id.charCodeAt(i)) >>> 0;
  return HEIGHTS[h % HEIGHTS.length];
}

export function tileTitle(post: Post): string {
  return post.previewTitle || post.mediaLabel || post.caption;
}

/**
 * Two-column grid. Tapping a tile opens the normal post view.
 * `nicheBorders` outlines each tile in its niche's color, for grids that mix niches.
 * `cards` sets each tile on a cream card like Home's posts (new look on Discover, founder Dec 7 2026).
 */
export function FeedGrid({ posts, nicheBorders = false, cards = false }: { posts: Post[]; nicheBorders?: boolean; cards?: boolean }) {
  // Fill whichever column is shorter, so columns stay balanced.
  const cols: Post[][] = [[], []];
  const heights = [0, 0];
  for (const p of posts) {
    const i = heights[0] <= heights[1] ? 0 : 1;
    cols[i].push(p);
    heights[i] += tileHeight(p) + 60;
  }
  return (
    <View style={[styles.row, cards && styles.cardRow]}>
      {cols.map((col, i) => (
        <View key={i} style={styles.col}>
          {col.map((p) => (
            cards ? <CardTile key={p.id} post={p} nicheBorder={nicheBorders} /> : <GridTile key={p.id} post={p} nicheBorder={nicheBorders} />
          ))}
        </View>
      ))}
    </View>
  );
}

export function GridTile({ post, nicheBorder = false, interactive = true }: { post: Post; nicheBorder?: boolean; interactive?: boolean }) {
  const router = useRouter();
  const { state, usersById, actions } = useStore();
  const niche = useNiches()[post.niche];
  const surface = useSurface();
  const saved = !!state.saves[post.id];
  const savePost = useSavePost();
  const swiping = useSwipeBlocked();
  const locked = !hasAccess(state, post);
  const title = tileTitle(post);
  const height = tileHeight(post);
  const inset = nicheBorder ? NICHE_BORDER : 0;
  const frame = nicheBorder ? { borderWidth: NICHE_BORDER, borderColor: niche.accent, borderRadius: 18 } : { borderRadius: 16 };

  return (
    <View style={styles.tile}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${niche.label} post: ${title}`}
        disabled={!interactive}
        onPress={() => !swiping() && router.push({ pathname: '/post/[id]', params: { id: post.id } })}
        style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
        <View style={[frame, { overflow: 'hidden' }]}>
          {post.kind === 'text' ? (
            <View style={[styles.textTile, { height: height - inset * 2, backgroundColor: niche.field }]}>
              <Text style={[styles.textTileText, { color: niche.ink }]} numberOfLines={5}>{post.caption}</Text>
            </View>
          ) : (
            <MediaPlaceholder post={post} height={height - inset * 2} radius={nicheBorder ? 15 : 16} showLabel={false} />
          )}
          {locked ? (
            <View style={styles.lockVeil}>
              <View style={styles.lockPill}>
                <LockIcon size={12} color="#FFFFFF" />
                <Text style={styles.lockText}>Members</Text>
              </View>
            </View>
          ) : null}
        </View>
        <Text style={[styles.title, { color: surface.text }]} numberOfLines={2}>{title}</Text>
        <Text style={[styles.user, { color: surface.muted }]} numberOfLines={1}>{usersById[post.authorId]?.username}</Text>
      </Pressable>
      {interactive && post.kind !== 'text' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Saved' : 'Save'}
          accessibilityState={{ selected: saved }}
          onPress={() => !swiping() && savePost(post.id)}
          hitSlop={4}
          style={[styles.save, { backgroundColor: saved ? niche.accent : 'rgba(255,255,255,0.94)', top: height - 46 - inset, right: 6 + inset }]}>
          <BookmarkIcon size={17} filled={saved} color={saved ? '#FFFFFF' : colors.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Discover's photo-first card (founder picked option C, Dec 7 2026; canvas page
 * "Discover · new look"): the photo fills the whole card, Save sits at its top
 * right, and the serif title and the poster are written over the bottom in
 * white on a soft dark fade. On grids that mix niches the card keeps a thin
 * border in its niche's second color. Text posts stay a card in the niche's
 * pale color with the words in its ink.
 */
export function CardTile({ post, nicheBorder = false }: { post: Post; nicheBorder?: boolean }) {
  const router = useRouter();
  const { state, usersById } = useStore();
  const niche = useNiches()[post.niche];
  const saved = !!state.saves[post.id];
  const savePost = useSavePost();
  const locked = !hasAccess(state, post);
  const title = tileTitle(post);
  const author = usersById[post.authorId];
  const text = post.kind === 'text';
  const height = Math.round(tileHeight(post) * 0.86) + 60;
  const ink = text ? niche.ink : '#FFFFFF';
  return (
    <View style={[styles.card, { shadowColor: niche.ink }, nicheBorder && { borderWidth: 2, borderColor: niche.second }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${niche.label} post: ${title}`}
        onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
        style={({ pressed }) => [styles.cardClip, { height, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        {text ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: niche.field }]} />
        ) : (
          <>
            <MediaPlaceholder post={post} height={height} radius={0} showLabel={false} />
            <Scrim from={0.3} strength={0.78} id={`card-${post.id}`} />
          </>
        )}
        {locked ? (
          <View style={styles.lockVeil}>
            <View style={styles.lockPill}>
              <LockIcon size={12} color="#FFFFFF" />
              <Text style={styles.lockText}>Members</Text>
            </View>
          </View>
        ) : null}
        <View style={styles.cardWords}>
          <Text style={[text ? styles.cardQuote : styles.cardTitle, { color: ink }, !text && styles.onPhoto]} numberOfLines={text ? 5 : 3}>
            {text ? `“${post.caption}”` : title}
          </Text>
          <View style={styles.cardBy}>
            <Avatar user={author} size={20} />
            <Text style={[styles.cardUser, { color: ink }, !text && styles.onPhoto]} numberOfLines={1}>{author?.username}</Text>
          </View>
        </View>
      </Pressable>
      {!text ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Saved' : 'Save'}
          accessibilityState={{ selected: saved }}
          onPress={() => savePost(post.id)}
          hitSlop={4}
          style={[styles.save, { backgroundColor: saved ? niche.ink : 'rgba(255,255,255,0.94)', top: 8, right: 8 }]}>
          <BookmarkIcon size={17} filled={saved} color={saved ? '#FFFFFF' : niche.ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cardRow: { paddingHorizontal: 14, gap: 12 },
  card: { borderRadius: 20, backgroundColor: colors.card, ...CARD_SHADOW, shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  cardClip: { borderRadius: 20, overflow: 'hidden' },
  cardWords: { position: 'absolute', left: 12, right: 12, bottom: 11, gap: 6 },
  cardTitle: { fontFamily: fonts.display, fontSize: 21, lineHeight: 22 },
  cardQuote: { fontFamily: fonts.displayItalic, fontSize: 19, lineHeight: 22 },
  cardBy: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardUser: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  onPhoto: { textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingTop: 12, alignItems: 'flex-start' },
  col: { flex: 1, minWidth: 0, gap: 14 },
  tile: { position: 'relative' },
  textTile: { padding: 14, justifyContent: 'flex-end' },
  textTileText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  title: { fontSize: 14, fontWeight: '600', lineHeight: 18, color: colors.text, marginTop: 6, paddingHorizontal: 2 },
  user: { fontSize: 12, color: colors.textMuted, marginTop: 2, paddingHorizontal: 2 },
  lockVeil: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,22,26,0.5)', alignItems: 'center', justifyContent: 'center' },
  lockPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(20,22,26,0.8)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  lockText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  save: { position: 'absolute', width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
});
