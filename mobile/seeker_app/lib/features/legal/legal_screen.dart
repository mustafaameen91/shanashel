import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/l10n.dart';
import '../../core/network/api_client.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/skeleton.dart';

class LegalDoc {
  const LegalDoc({required this.titleAr, required this.bodyAr});
  final String titleAr;
  final String bodyAr;

  factory LegalDoc.fromJson(Map<String, dynamic> j) =>
      LegalDoc(titleAr: j['titleAr'] as String, bodyAr: j['bodyAr'] as String);
}

/// Fetches an editable legal/info page (privacy | terms | about) from the CMS.
final legalProvider = FutureProvider.family<LegalDoc, String>((
  ref,
  slug,
) async {
  final data = await ref.read(apiClientProvider).getData('/legal/$slug');
  return LegalDoc.fromJson(data as Map<String, dynamic>);
});

class LegalScreen extends ConsumerWidget {
  const LegalScreen({super.key, required this.slug, required this.title});
  final String slug;
  final String title;

  static const String path = '/legal';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final async = ref.watch(legalProvider(slug));
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(title: title),
      body: async.when(
        loading: () => const PageSkeleton(rows: 5),
        error: (_, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(Tokens.sXl),
            child: Text(
              l.legalLoadError,
              style: AppText.body.copyWith(color: Tokens.slate),
              textAlign: TextAlign.center,
            ),
          ),
        ),
        data: (doc) => SingleChildScrollView(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(doc.titleAr, style: AppText.title),
              const SizedBox(height: Tokens.sLg),
              Text(
                doc.bodyAr,
                style: AppText.body.copyWith(height: 1.9, color: Tokens.ink),
              ),
              const SizedBox(height: Tokens.sXl),
            ],
          ),
        ),
      ),
    );
  }
}
