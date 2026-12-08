import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'agency_listing.dart';
import 'listing_form_screen.dart';
import 'my_listings_controller.dart';

class MyListingsScreen extends ConsumerWidget {
  const MyListingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(myListingsProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('عقاراتي'),
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: Tokens.petrol,
        foregroundColor: Colors.white,
        icon: const Icon(AppIcons.add),
        label: const Text('إضافة عقار'),
        onPressed: () => context.push(ListingFormScreen.path),
      ),
      body: RefreshIndicator(
        color: Tokens.petrol,
        onRefresh: () => ref.read(myListingsProvider.notifier).refresh(),
        child: async.when(
          data: (items) => items.isEmpty
              ? ListView(
                  children: [
                    const SizedBox(height: 160),
                    const Icon(AppIcons.home, size: 56, color: Tokens.slate),
                    const SizedBox(height: Tokens.sLg),
                    Center(
                      child: Text('لا توجد عقارات بعد', style: AppText.title),
                    ),
                  ],
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(
                    Tokens.sLg,
                    Tokens.sLg,
                    Tokens.sLg,
                    96,
                  ),
                  itemCount: items.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: Tokens.sMd),
                  itemBuilder: (context, i) => _Card(listing: items[i]),
                ),
          loading: () => const Center(
            child: CircularProgressIndicator(color: Tokens.petrol),
          ),
          error: (_, _) => Center(
            child: FilledButton(
              onPressed: () => ref.read(myListingsProvider.notifier).refresh(),
              child: const Text('إعادة المحاولة'),
            ),
          ),
        ),
      ),
    );
  }
}

class _Card extends ConsumerWidget {
  const _Card({required this.listing});
  final AgencyListing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (statusLabel, statusColor) = listingStatusMeta(listing.status);
    final (reviewLabel, reviewColor) = reviewMeta(listing.reviewState);
    return Container(
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => context.push(ListingFormScreen.path, extra: listing),
            child: Row(
              children: [
                SizedBox(
                  width: 92,
                  height: 92,
                  child: listing.imageUrl.isEmpty
                      ? Container(color: Tokens.line)
                      : Image.network(
                          listing.imageUrl,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) =>
                              Container(color: Tokens.line),
                        ),
                ),
                const SizedBox(width: Tokens.sMd),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        listing.titleAr,
                        style: AppText.body.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${listing.districtAr} · ${listing.referenceCode}',
                        style: AppText.caption.copyWith(color: Tokens.slate),
                      ),
                      if (listing.reviewNote != null &&
                          listing.reviewState != 'approved') ...[
                        const SizedBox(height: 2),
                        Text(
                          listing.reviewNote!,
                          style: AppText.micro.copyWith(color: Tokens.flag),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          _pill(statusLabel, statusColor),
                          const SizedBox(width: 6),
                          if (listing.reviewState != 'approved') ...[
                            _pill(reviewLabel, reviewColor),
                            const SizedBox(width: 6),
                          ],
                          if (listing.needsAvailabilityConfirm) ...[
                            _pill('يحتاج تأكيد', Tokens.flag),
                            const SizedBox(width: 6),
                          ],
                          if (listing.isVerified)
                            const Icon(
                              AppIcons.verified,
                              size: 16,
                              color: Tokens.petrol,
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                const Padding(
                  padding: EdgeInsets.all(Tokens.sMd),
                  child: Icon(AppIcons.chevron, color: Tokens.slate),
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          Row(
            children: [
              Expanded(
                child: TextButton.icon(
                  onPressed: () => _pickStatus(context, ref),
                  icon: const Icon(
                    AppIcons.filter,
                    size: 16,
                    color: Tokens.petrol,
                  ),
                  label: Text(
                    'تغيير الحالة',
                    style: AppText.caption.copyWith(
                      color: Tokens.petrol,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
              if (listing.status == 'available' || listing.status == 'expired')
                Expanded(
                  child: TextButton.icon(
                    onPressed: () => ref
                        .read(myListingsProvider.notifier)
                        .confirmAvailable(listing.id),
                    icon: Icon(
                      AppIcons.check,
                      size: 16,
                      color: listing.needsAvailabilityConfirm
                          ? Tokens.flag
                          : Tokens.gain,
                    ),
                    label: Text(
                      'تأكيد التوفّر',
                      style: AppText.caption.copyWith(
                        color: listing.needsAvailabilityConfirm
                            ? Tokens.flag
                            : Tokens.gain,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Future<void> _pickStatus(BuildContext context, WidgetRef ref) async {
    const options = [
      ('draft', 'مسودة'),
      ('available', 'متاح'),
      ('reserved', 'محجوز'),
      ('sold', 'مباع'),
      ('rented', 'مؤجّر'),
      ('expired', 'منتهي'),
      ('archived', 'مؤرشف'),
    ];
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusL),
        ),
      ),
      builder: (sheetCtx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sLg,
            0,
            Tokens.sLg,
            Tokens.sLg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.only(bottom: Tokens.sMd),
                child: Text('حالة العقار', style: AppText.title),
              ),
              ...options.map((o) {
                final (value, label) = o;
                final (lbl, color) = listingStatusMeta(value);
                final current = listing.status == value;
                return Padding(
                  padding: const EdgeInsets.only(bottom: Tokens.sSm),
                  child: Material(
                    color: current
                        ? color.withValues(alpha: 0.12)
                        : Tokens.surface,
                    borderRadius: BorderRadius.circular(Tokens.radiusM),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(Tokens.radiusM),
                      onTap: current
                          ? null
                          : () {
                              Navigator.of(sheetCtx).pop();
                              ref
                                  .read(myListingsProvider.notifier)
                                  .setStatus(listing.id, value);
                            },
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 52),
                        padding: const EdgeInsets.symmetric(
                          horizontal: Tokens.sLg,
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 10,
                              height: 10,
                              decoration: BoxDecoration(
                                color: color,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: Tokens.sMd),
                            Expanded(
                              child: Text(
                                label,
                                style: AppText.body.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            if (current)
                              const Icon(
                                AppIcons.check,
                                size: 18,
                                color: Tokens.petrol,
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              }),
            ],
          ),
        ),
      ),
    );
  }

  Widget _pill(String label, Color color) => Container(
    padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.14),
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
    ),
    child: Text(
      label,
      style: AppText.micro.copyWith(color: color, fontWeight: FontWeight.w700),
    ),
  );
}

/// Arabic label + colour for a listing lifecycle status.
(String, Color) listingStatusMeta(String s) => switch (s) {
  'draft' => ('مسودة', Tokens.slate),
  'available' => ('متاح', Tokens.gain),
  'reserved' => ('محجوز', Tokens.brass),
  'sold' => ('مباع', Tokens.slate),
  'rented' => ('مؤجّر', Tokens.petrol),
  'expired' => ('منتهي', Tokens.flag),
  'archived' => ('مؤرشف', Tokens.slate),
  _ => (s, Tokens.slate),
};

/// Arabic label + colour for a listing's publish-review state.
(String, Color) reviewMeta(String s) => switch (s) {
  'pending' => ('قيد المراجعة', Tokens.brass),
  'needs_edit' => ('يحتاج تعديل', Tokens.petrol),
  'rejected' => ('مرفوض', Tokens.flag),
  _ => ('منشور', Tokens.gain),
};
