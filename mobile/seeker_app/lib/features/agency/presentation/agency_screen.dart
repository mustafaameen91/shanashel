import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/models/listing.dart';
import '../../../shared/widgets/agency_logo.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../shared/widgets/listing_card.dart';
import '../../../shared/widgets/skeleton.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_shadows.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../enquiries/contact_listing.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../saved/controller/favourites_controller.dart';
import '../data/agency_repository.dart';

/// An agency's public page: who they are + every listing they present.
class AgencyScreen extends ConsumerWidget {
  const AgencyScreen({super.key, required this.agencyId, this.name});

  final String agencyId;
  final String? name; // shown while loading

  static const String path = '/agency';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final async = ref.watch(agencyProvider(agencyId));
    final favs = ref.watch(favouritesProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(title: async.asData?.value.nameAr ?? name ?? ''),
            Expanded(
              child: async.when(
                loading: () => ListView(
                  padding: const EdgeInsets.all(Tokens.sLg),
                  children: const [
                    SkeletonBox(height: 120, radius: Tokens.radiusL),
                    SizedBox(height: Tokens.sLg),
                    SkeletonBox(height: 220, radius: Tokens.radiusL),
                  ],
                ),
                error: (_, _) => EmptyState(
                  icon: AppIcons.error,
                  title: l.loadErrorTitle,
                  message: l.loadErrorMsg,
                  actionLabel: l.retry,
                  onAction: () => ref.invalidate(agencyProvider(agencyId)),
                ),
                data: (a) => ListView(
                  padding: const EdgeInsets.fromLTRB(
                    Tokens.sLg,
                    Tokens.sSm,
                    Tokens.sLg,
                    Tokens.s3xl,
                  ),
                  children: [
                    _Header(agency: a),
                    const SizedBox(height: Tokens.sXl),
                    Text(
                      l.agencyListingsTitle(Fmt.number(a.listings.length)),
                      style: AppText.title,
                    ),
                    const SizedBox(height: Tokens.sMd),
                    if (a.listings.isEmpty)
                      EmptyState(
                        icon: AppIcons.home,
                        title: l.agencyNoListings,
                      )
                    else
                      for (final x in a.listings)
                        Padding(
                          padding: const EdgeInsets.only(bottom: Tokens.sXs),
                          child: ListingCard(
                            listing: x,
                            isFavourite: favs.contains(x.id),
                            onFavourite: () => ref
                                .read(favouritesProvider.notifier)
                                .toggle(x.id),
                            onTap: () => _open(context, x),
                            onCall: () => contactListing(
                              context,
                              ref,
                              x.id,
                              EnquiryChannel.call,
                            ),
                            onWhatsapp: () => contactListing(
                              context,
                              ref,
                              x.id,
                              EnquiryChannel.whatsapp,
                            ),
                          ),
                        ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _open(BuildContext context, Listing x) =>
      context.push('${ListingDetailScreen.path}/${x.id}', extra: x);
}

class _Header extends StatelessWidget {
  const _Header({required this.agency});
  final AgencyProfile agency;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final rows = <(IconData, String)>[
      if ((agency.addressAr ?? '').isNotEmpty)
        (AppIcons.location, agency.addressAr!),
      if ((agency.hoursAr ?? '').isNotEmpty) (AppIcons.time, agency.hoursAr!),
      if ((agency.serviceAreasAr ?? '').isNotEmpty)
        (AppIcons.map, agency.serviceAreasAr!),
      if ((agency.licenseNumber ?? '').isNotEmpty)
        (AppIcons.terms, l.agencyLicense(Fmt.iso(agency.licenseNumber!))),
    ];
    return Container(
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusL),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AgencyLogo(url: agency.logoUrl, name: agency.nameAr, size: 56),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(agency.nameAr, style: AppText.title),
                    Text(
                      l.agencyListingsCount(Fmt.number(agency.listings.length)),
                      style: AppText.caption,
                    ),
                  ],
                ),
              ),
            ],
          ),
          if ((agency.descriptionAr ?? '').isNotEmpty) ...[
            const SizedBox(height: Tokens.sMd),
            Text(
              agency.descriptionAr!,
              style: AppText.body.copyWith(color: Tokens.slate),
            ),
          ],
          for (final r in rows) ...[
            const SizedBox(height: Tokens.sSm),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Icon(r.$1, size: 16, color: Tokens.petrol),
                ),
                const SizedBox(width: Tokens.sSm),
                Expanded(child: Text(r.$2, style: AppText.caption)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: Row(
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => Navigator.of(context).maybePop(),
            child: const GlassSurface(
              circle: true,
              padding: EdgeInsets.all(Tokens.sSm + 2),
              child: Icon(AppIcons.back, size: 20, color: Tokens.ink),
            ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: AppText.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          const SizedBox(width: 40),
        ],
      ),
    );
  }
}
