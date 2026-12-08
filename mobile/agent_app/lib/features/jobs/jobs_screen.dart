import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../auth/login_screen.dart';
import '../capture/capture_screen.dart';
import 'job.dart';
import 'jobs_controller.dart';

class JobsScreen extends ConsumerWidget {
  const JobsScreen({super.key});
  static const String path = '/jobs';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final jobsAsync = ref.watch(jobsProvider);

    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('عقارات بحاجة للتوثيق'),
        actions: [
          IconButton(
            icon: const Icon(AppIcons.error, color: Tokens.slate),
            tooltip: 'تسجيل الخروج',
            onPressed: () async {
              await ref.read(authProvider.notifier).signOut();
              if (context.mounted) context.go(LoginScreen.path);
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        color: Tokens.petrol,
        onRefresh: () => ref.read(jobsProvider.notifier).refresh(),
        child: jobsAsync.when(
          data: (jobs) => jobs.isEmpty
              ? _empty(context)
              : ListView.separated(
                  padding: const EdgeInsets.all(Tokens.sLg),
                  itemCount: jobs.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: Tokens.sMd),
                  itemBuilder: (context, i) => _JobCard(job: jobs[i]),
                ),
          loading: () => const Center(
            child: CircularProgressIndicator(color: Tokens.petrol),
          ),
          error: (_, _) => _error(context, ref),
        ),
      ),
    );
  }

  Widget _empty(BuildContext context) => ListView(
    children: [
      const SizedBox(height: 160),
      const Icon(AppIcons.verified, size: 56, color: Tokens.petrol),
      const SizedBox(height: Tokens.sLg),
      Center(child: Text('لا توجد عقارات بحاجة للتوثيق', style: AppText.title)),
    ],
  );

  Widget _error(BuildContext context, WidgetRef ref) => ListView(
    children: [
      const SizedBox(height: 160),
      const Icon(AppIcons.error, size: 56, color: Tokens.slate),
      const SizedBox(height: Tokens.sLg),
      Center(child: Text('تعذّر تحميل العقارات', style: AppText.title)),
      const SizedBox(height: Tokens.sLg),
      Center(
        child: FilledButton(
          onPressed: () => ref.read(jobsProvider.notifier).refresh(),
          child: const Text('إعادة المحاولة'),
        ),
      ),
    ],
  );
}

class _JobCard extends StatelessWidget {
  const _JobCard({required this.job});
  final Job job;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => context.push(CaptureScreen.path, extra: job),
      child: Container(
        decoration: BoxDecoration(
          color: Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          border: Border.all(color: Tokens.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: Row(
          children: [
            SizedBox(
              width: 96,
              height: 96,
              child: job.imageUrl.isEmpty
                  ? Container(color: Tokens.line)
                  : Image.network(
                      job.imageUrl,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => Container(color: Tokens.line),
                    ),
            ),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    job.titleAr,
                    style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      const Icon(
                        AppIcons.location,
                        size: 14,
                        color: Tokens.slate,
                      ),
                      const SizedBox(width: 2),
                      Text(
                        '${job.districtAr}، ${job.cityAr}',
                        style: AppText.caption,
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    job.referenceCode,
                    style: AppText.micro.copyWith(color: Tokens.slate),
                  ),
                ],
              ),
            ),
            const Padding(
              padding: EdgeInsets.all(Tokens.sMd),
              child: Icon(AppIcons.camera, color: Tokens.petrol),
            ),
          ],
        ),
      ),
    );
  }
}
