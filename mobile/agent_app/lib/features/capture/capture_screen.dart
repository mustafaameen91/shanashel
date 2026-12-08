import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../jobs/job.dart';
import '../jobs/jobs_controller.dart';

/// Capture on-site geo-tagged photos for a listing and submit a verification.
class CaptureScreen extends ConsumerStatefulWidget {
  const CaptureScreen({super.key, required this.job});
  final Job job;
  static const String path = '/capture';

  @override
  ConsumerState<CaptureScreen> createState() => _CaptureScreenState();
}

class _CaptureScreenState extends ConsumerState<CaptureScreen> {
  final _picker = ImagePicker();
  final List<XFile> _photos = [];
  bool _submitting = false;

  Future<void> _takePhoto() async {
    final shot = await _picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 90,
    );
    if (shot != null) setState(() => _photos.add(shot));
  }

  Future<Position?> _location() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      _snack('فعّل خدمة الموقع');
      return null;
    }
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) {
      perm = await Geolocator.requestPermission();
    }
    if (perm == LocationPermission.denied ||
        perm == LocationPermission.deniedForever) {
      _snack('نحتاج إذن الموقع لتوثيق العقار في مكانه');
      return null;
    }
    return Geolocator.getCurrentPosition();
  }

  Future<void> _submit() async {
    if (_photos.isEmpty) {
      _snack('التقط صورة واحدة على الأقل');
      return;
    }
    setState(() => _submitting = true);
    try {
      final pos = await _location();
      if (pos == null) return;
      final token = ref.read(authProvider.notifier).token!;
      final api = ref.read(apiProvider);

      final urls = <String>[];
      for (final p in _photos) {
        urls.add(
          await api.uploadPhoto('/api/v1/agency/media', token, File(p.path)),
        );
      }
      await api.post('/api/v1/agency/listings/${widget.job.id}/verify', {
        'lat': pos.latitude,
        'lng': pos.longitude,
        'capturedAt': DateTime.now().toUtc().toIso8601String(),
        'photoUrls': urls,
      }, token: token);
      await ref.read(jobsProvider.notifier).refresh();
      if (!mounted) return;
      _snack('تم إرسال التوثيق للمراجعة');
      context.pop();
    } on ApiException {
      _snack('تعذّر إرسال التوثيق');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _snack(String m) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(m)));

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('توثيق العقار'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(Tokens.sLg),
        children: [
          Text(widget.job.titleAr, style: AppText.title),
          const SizedBox(height: 2),
          Text(
            '${widget.job.districtAr}، ${widget.job.cityAr} · ${widget.job.referenceCode}',
            style: AppText.caption.copyWith(color: Tokens.slate),
          ),
          const SizedBox(height: Tokens.sLg),
          Container(
            padding: const EdgeInsets.all(Tokens.sMd),
            decoration: BoxDecoration(
              color: Tokens.petrol.withValues(alpha: 0.06),
              borderRadius: BorderRadius.circular(Tokens.radiusM),
            ),
            child: Row(
              children: [
                const Icon(AppIcons.location, size: 18, color: Tokens.petrol),
                const SizedBox(width: Tokens.sSm),
                Expanded(
                  child: Text(
                    'يُلتقط موقعك تلقائياً مع الصور لإثبات وجودك في العقار.',
                    style: AppText.caption,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: Tokens.sLg),
          if (_photos.isNotEmpty)
            GridView.count(
              crossAxisCount: 3,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: Tokens.sSm,
              crossAxisSpacing: Tokens.sSm,
              children: [
                for (var i = 0; i < _photos.length; i++)
                  Stack(
                    fit: StackFit.expand,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(Tokens.radiusS),
                        child: Image.file(
                          File(_photos[i].path),
                          fit: BoxFit.cover,
                        ),
                      ),
                      PositionedDirectional(
                        top: 2,
                        end: 2,
                        child: GestureDetector(
                          onTap: () => setState(() => _photos.removeAt(i)),
                          child: const CircleAvatar(
                            radius: 12,
                            backgroundColor: Colors.black54,
                            child: Icon(
                              Icons.close,
                              size: 14,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          const SizedBox(height: Tokens.sLg),
          OutlinedButton.icon(
            onPressed: _submitting ? null : _takePhoto,
            icon: const Icon(AppIcons.camera),
            label: const Text('التقاط صورة'),
            style: OutlinedButton.styleFrom(
              minimumSize: const Size.fromHeight(52),
              foregroundColor: Tokens.petrol,
              side: const BorderSide(color: Tokens.petrol),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusFull),
              ),
            ),
          ),
          const SizedBox(height: Tokens.sMd),
          FilledButton(
            onPressed: _submitting ? null : _submit,
            style: FilledButton.styleFrom(
              backgroundColor: Tokens.petrol,
              foregroundColor: Colors.white,
              minimumSize: const Size.fromHeight(52),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusFull),
              ),
            ),
            child: _submitting
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Text('إرسال التوثيق'),
          ),
        ],
      ),
    );
  }
}
