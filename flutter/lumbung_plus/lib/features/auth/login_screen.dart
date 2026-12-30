import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import 'auth_provider.dart';

/// Halaman Sign In — 100% selaras dengan blueprint Flow 2 - 1.svg.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final ok = await ref.read(authProvider.notifier).login(
          email: _emailCtrl.text,
          password: _passwordCtrl.text,
        );
    if (ok && mounted) {
      context.go('/dashboard');
    }
  }

  InputDecoration _loginFieldDecoration({
    Widget? suffixIcon,
  }) {
    return InputDecoration(
      filled: true,
      fillColor: AppColors.inputBg,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      suffixIcon: suffixIcon,
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.input),
        borderSide: const BorderSide(color: AppColors.border, width: 0.9),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.input),
        borderSide: const BorderSide(color: Color(0xFFB8C0CC), width: 1.1),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.input),
        borderSide: const BorderSide(color: AppColors.redText, width: 1),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.input),
        borderSide: const BorderSide(color: AppColors.redText, width: 1.1),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final screenHeight = MediaQuery.of(context).size.height;

    return Scaffold(
      backgroundColor: AppColors.surface,
      body: SafeArea(
        child: SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: screenHeight - MediaQuery.of(context).padding.top,
            ),
            child: IntrinsicHeight(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // 1. Grafis konstelasi jaringan di bagian atas (Flow 2 - 1)
                  SizedBox(
                    height: 195,
                    width: double.infinity,
                    child: CustomPaint(
                      painter: _ConstellationPainter(),
                    ),
                  ),

                  // 2. Form Sign In
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 30),
                    child: Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 380),
                        child: Form(
                          key: _formKey,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              const SizedBox(height: 10),
                              const Text(
                                'Sign In',
                                style: TextStyle(
                                  fontSize: 32,
                                  fontWeight: FontWeight.w500,
                                  color: AppColors.textPrimary,
                                  letterSpacing: -0.6,
                                ),
                              ),
                              const SizedBox(height: 22),

                              const Text(
                                'Email Anda',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                  color: AppColors.textMuted,
                                ),
                              ),
                              const SizedBox(height: 6),
                              TextFormField(
                                controller: _emailCtrl,
                                keyboardType: TextInputType.emailAddress,
                                autofillHints: const [AutofillHints.email],
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  color: AppColors.textPrimary,
                                ),
                                decoration: _loginFieldDecoration(),
                                validator: (v) =>
                                    (v == null || v.trim().isEmpty) ? 'Email wajib diisi' : null,
                              ),
                              const SizedBox(height: 16),

                              const Text(
                                'Password',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                  color: AppColors.textMuted,
                                ),
                              ),
                              const SizedBox(height: 6),
                              TextFormField(
                                controller: _passwordCtrl,
                                obscureText: _obscure,
                                autofillHints: const [AutofillHints.password],
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  color: AppColors.textPrimary,
                                ),
                                decoration: _loginFieldDecoration(
                                  suffixIcon: IconButton(
                                    onPressed: () => setState(() => _obscure = !_obscure),
                                    icon: Icon(
                                      _obscure
                                          ? Icons.visibility_off_outlined
                                          : Icons.visibility_outlined,
                                      color: AppColors.iconMuted,
                                      size: 19,
                                    ),
                                  ),
                                ),
                                validator: (v) =>
                                    (v == null || v.isEmpty) ? 'Password wajib diisi' : null,
                              ),

                              if (auth.error != null) ...[
                                const SizedBox(height: 12),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                  decoration: BoxDecoration(
                                    color: AppColors.redBg,
                                    borderRadius: BorderRadius.circular(AppRadius.input),
                                  ),
                                  child: Text(
                                    auth.error!,
                                    style: const TextStyle(fontSize: 12, color: AppColors.redText),
                                  ),
                                ),
                              ],

                              const SizedBox(height: 20),

                              // Tombol gelap Sign In
                              SizedBox(
                                height: 44,
                                child: ElevatedButton(
                                  onPressed: auth.isLoading ? null : _submit,
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: const Color(0xFF22262A),
                                    foregroundColor: Colors.white,
                                    elevation: 0,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(AppRadius.button),
                                    ),
                                  ),
                                  child: auth.isLoading
                                      ? const SizedBox(
                                          width: 18,
                                          height: 18,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                            color: Colors.white,
                                          ),
                                        )
                                      : const Text(
                                          'Sign In',
                                          style: TextStyle(
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w500,
                                          ),
                                        ),
                                ),
                              ),

                              const SizedBox(height: 14),
                              const Center(
                                child: Text(
                                  'or',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 14),

                              // Tombol putih Sign In with Google
                              SizedBox(
                                height: 44,
                                child: OutlinedButton(
                                  onPressed: auth.isLoading
                                      ? null
                                      : () {
                                          showLumbungSnack(
                                            context,
                                            'Gunakan email & password akun organisasi Anda untuk login terikat DPoP.',
                                          );
                                        },
                                  style: OutlinedButton.styleFrom(
                                    backgroundColor: AppColors.surface,
                                    foregroundColor: AppColors.textPrimary,
                                    side: const BorderSide(color: AppColors.border, width: 0.9),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(AppRadius.button),
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CustomPaint(painter: _GoogleLogoPainter()),
                                      ),
                                      const SizedBox(width: 10),
                                      const Text(
                                        'Sign In with Google',
                                        style: TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w500,
                                          color: AppColors.textPrimary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),

                  const Spacer(),

                  // 3. Logo Lumbung+ di bagian bawah tengah (Flow 2 - 1)
                  Padding(
                    padding: const EdgeInsets.only(top: 28, bottom: 26),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        SizedBox(
                          width: 34,
                          height: 34,
                          child: CustomPaint(painter: _LumbungLogoPainter()),
                        ),
                        const SizedBox(width: 8),
                        RichText(
                          text: const TextSpan(
                            style: TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF5D6673),
                              letterSpacing: -0.5,
                            ),
                            children: [
                              TextSpan(text: 'Lumbung'),
                              WidgetSpan(
                                alignment: PlaceholderAlignment.top,
                                child: Text(
                                  '+',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF475569),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Grafis konstelasi / jaringan node di bagian atas Flow 2 - 1.
class _ConstellationPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final nodes = <Offset>[
      Offset(w * 0.25, -h * 0.05),
      Offset(w * 0.42, -h * 0.08),
      Offset(w * 0.72, -h * 0.02),
      Offset(w * 0.02, h * 0.48),
      Offset(w * 0.24, h * 0.30),
      Offset(w * 0.48, h * 0.44),
      Offset(w * 0.94, h * 0.16),
      Offset(w * 0.18, h * 0.90),
      Offset(w * 0.71, h * 0.80),
    ];

    const edges = <(int, int)>[
      (0, 3),
      (0, 4),
      (1, 4),
      (1, 5),
      (1, 6),
      (2, 5),
      (2, 6),
      (3, 4),
      (3, 7),
      (4, 5),
      (4, 7),
      (4, 8),
      (5, 6),
      (5, 7),
      (5, 8),
      (6, 8),
      (7, 8),
    ];

    final linePaint = Paint()
      ..color = const Color(0xFFD5DCE4)
      ..strokeWidth = 1.0
      ..style = PaintingStyle.stroke;

    for (final (a, b) in edges) {
      canvas.drawLine(nodes[a], nodes[b], linePaint);
    }

    final dotPaint = Paint()
      ..color = const Color(0xFF7B8898)
      ..style = PaintingStyle.fill;

    for (var i = 0; i < nodes.length; i++) {
      final radius = (i == 3 || i == 6) ? 2.4 : 4.0;
      canvas.drawCircle(nodes[i], radius, dotPaint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Ikon Google "G" multi-warna.
class _GoogleLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = size.width * 0.42;
    final stroke = size.width * 0.18;

    final rect = Rect.fromCircle(center: c, radius: r);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.butt;

    // Biru (kanan & bar tengah)
    paint.color = const Color(0xFF4285F4);
    canvas.drawArc(rect, -0.25, 1.35, false, paint);
    canvas.drawLine(
      Offset(c.dx, c.dy + stroke * 0.05),
      Offset(c.dx + r + stroke * 0.45, c.dy + stroke * 0.05),
      paint,
    );

    // Hijau (bawah)
    paint.color = const Color(0xFF34A853);
    canvas.drawArc(rect, 1.05, 1.25, false, paint);

    // Kuning (kiri)
    paint.color = const Color(0xFFFBBC05);
    canvas.drawArc(rect, 2.25, 1.15, false, paint);

    // Merah (atas)
    paint.color = const Color(0xFFEA4335);
    canvas.drawArc(rect, 3.35, 1.85, false, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Ikon rumah + tanda plus Lumbung+ di bawah halaman Sign In.
class _LumbungLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final housePaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFF4B5563), Color(0xFFCBD5E1)],
      ).createShader(Rect.fromLTWH(0, 0, w, h))
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.14
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final path = Path()
      ..moveTo(w * 0.56, h * 0.80)
      ..lineTo(w * 0.18, h * 0.80)
      ..lineTo(w * 0.18, h * 0.40)
      ..lineTo(w * 0.48, h * 0.16)
      ..lineTo(w * 0.78, h * 0.40)
      ..lineTo(w * 0.78, h * 0.56);
    canvas.drawPath(path, housePaint);

    final plusPaint = Paint()
      ..color = const Color(0xFF475569)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.12
      ..strokeCap = StrokeCap.round;

    final px = w * 0.76;
    final py = h * 0.77;
    final pr = w * 0.14;
    canvas.drawLine(Offset(px - pr, py), Offset(px + pr, py), plusPaint);
    canvas.drawLine(Offset(px, py - pr), Offset(px, py + pr), plusPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
