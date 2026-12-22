import 'package:flutter/material.dart';

import '../../data/api_client.dart';
import '../../state/app_state.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import '../../widgets/entity_picker.dart';
import '../../widgets/vehicle_form.dart';

/// 02 Sign up → (new) Entity → 03 Register plate → Home · pending (04).
class SignUpFlow extends StatefulWidget {
  const SignUpFlow({super.key});

  @override
  State<SignUpFlow> createState() => _SignUpFlowState();
}

class _SignUpFlowState extends State<SignUpFlow> {
  static const _steps = 3;
  int _step = 0;

  // Step 1 · details
  final _detailsKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;

  // Step 2 · entity
  int? _entityId;
  bool _entityError = false;

  // Step 3 · vehicle
  final _plate = TextEditingController();
  final _makeModel = TextEditingController();
  final _color = TextEditingController();
  bool _vehicleErrors = false;

  @override
  void dispose() {
    for (final c in [_name, _email, _phone, _password, _plate, _makeModel, _color]) {
      c.dispose();
    }
    super.dispose();
  }

  void _back() {
    if (_step == 0) {
      Navigator.of(context).pop();
    } else {
      setState(() => _step--);
    }
  }

  bool _busy = false;
  String? _serverError;

  Future<void> _next() async {
    FocusScope.of(context).unfocus();
    if (_busy) return;
    final state = AppScope.read(context);
    switch (_step) {
      case 0:
        if (_detailsKey.currentState!.validate()) setState(() => _step = 1);
      case 1:
        if (_entityId == null) {
          setState(() => _entityError = true);
        } else {
          setState(() => _step = 2);
        }
      case 2:
        if (!VehicleForm.isValid(_plate, _makeModel, _color)) {
          setState(() => _vehicleErrors = true);
          return;
        }
        final navigator = Navigator.of(context);
        setState(() {
          _busy = true;
          _serverError = null;
        });
        try {
          await state.signUp(
            fullName: _name.text,
            email: _email.text,
            phone: _phone.text,
            password: _password.text,
            entityId: _entityId!,
            plate: AppState.formatPlate(_plate.text),
            makeModel: _makeModel.text.trim(),
            color: _color.text.trim(),
          );
          // Root widget now shows the home shell; drop the sign-up route.
          navigator.popUntil((r) => r.isFirst);
        } on ApiException catch (e) {
          if (!mounted) return;
          setState(() {
            _serverError = e.message;
            // Send the driver back to the step that holds the problem.
            if (e.code == 'email_taken' || e.code == 'phone_taken' ||
                e.code == 'validation_error') {
              _step = 0;
            } else if (e.code == 'plate_taken') {
              _step = 2;
            }
          });
        } on NetworkException catch (e) {
          if (mounted) setState(() => _serverError = e.message);
        } finally {
          if (mounted) setState(() => _busy = false);
        }
    }
  }

  @override
  Widget build(BuildContext context) {
    final titles = ['YOUR DETAILS', 'YOUR ENTITY', 'YOUR VEHICLE'];
    final headings = ['Create your account', 'Who do you park for?', 'Register your plate'];
    final subtitles = [
      'You will use your email and password to log in.',
      'Choose your university, company or site. Once the admin approves your plate, '
          'you can park at any of its locations.',
      'The gate camera reads this plate. An admin approves it before the gate opens for you.',
    ];
    final buttons = ['Continue', 'Continue', 'Submit for approval'];

    return PopScope(
      canPop: _step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Scaffold(
        appBar: AppBar(
          leading: IconButton(
            icon: const Icon(Icons.arrow_back),
            tooltip: 'Back',
            onPressed: _back,
          ),
          title: const Text('Back'),
          titleSpacing: 0,
        ),
        body: SafeArea(
          child: Column(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(24, 4, 24, 24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _StepProgress(step: _step, total: _steps),
                      const SizedBox(height: 14),
                      Text('STEP ${_step + 1} OF $_steps · ${titles[_step]}',
                          style: AppText.label.copyWith(color: AppColors.skyText)),
                      const SizedBox(height: 6),
                      Text(headings[_step], style: AppText.title),
                      const SizedBox(height: 6),
                      Text(subtitles[_step], style: AppText.bodyMuted),
                      if (_serverError != null) ...[
                        const SizedBox(height: 14),
                        MessageBanner(tone: MessageTone.error, text: _serverError!),
                      ],
                      const SizedBox(height: 24),
                      AnimatedSwitcher(
                        duration: const Duration(milliseconds: 200),
                        child: KeyedSubtree(
                          key: ValueKey(_step),
                          child: switch (_step) {
                            0 => _detailsForm(),
                            1 => EntityPicker(
                                selectedId: _entityId,
                                showError: _entityError,
                                onChanged: (id) => setState(() => _entityId = id),
                              ),
                            _ => VehicleForm(
                                plate: _plate,
                                makeModel: _makeModel,
                                color: _color,
                                showErrors: _vehicleErrors,
                              ),
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 16),
                child: FilledButton(
                  onPressed: _busy ? null : _next,
                  child: Text(_busy ? 'Creating your account…' : buttons[_step]),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _detailsForm() {
    return Form(
      key: _detailsKey,
      autovalidateMode: AutovalidateMode.onUserInteraction,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _field(
            'Full name',
            TextFormField(
              controller: _name,
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.next,
              autofillHints: const [AutofillHints.name],
              decoration: const InputDecoration(hintText: 'John Doe'),
              validator: (v) => (v ?? '').trim().length < 3 ? 'Enter your full name' : null,
            ),
          ),
          _field(
            'Email',
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
              autofillHints: const [AutofillHints.email],
              decoration: const InputDecoration(hintText: 'email@gmail.com'),
              validator: (v) {
                final value = (v ?? '').trim();
                if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(value)) {
                  return 'Enter a valid email address';
                }
                return null;
              },
            ),
          ),
          _field(
            'Phone',
            TextFormField(
              controller: _phone,
              keyboardType: TextInputType.phone,
              textInputAction: TextInputAction.next,
              autofillHints: const [AutofillHints.telephoneNumber],
              decoration: const InputDecoration(hintText: '+961 70 123 456'),
              validator: (v) {
                final digits = (v ?? '').replaceAll(RegExp(r'\D'), '');
                if (digits.length < 7) return 'Enter a valid phone number';
                return null;
              },
            ),
          ),
          _field(
            'Password',
            TextFormField(
              controller: _password,
              obscureText: _obscure,
              autofillHints: const [AutofillHints.newPassword],
              decoration: InputDecoration(
                hintText: 'At least 8 characters',
                helperText: 'Use 8+ characters with a number',
                suffixIcon: IconButton(
                  icon: Icon(
                      _obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                  onPressed: () => setState(() => _obscure = !_obscure),
                ),
              ),
              validator: (v) {
                final value = v ?? '';
                if (value.length < 8 || !value.contains(RegExp(r'\d'))) {
                  return 'Too weak: use 8+ characters with a number';
                }
                return null;
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _field(String label, Widget input) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 13.5, fontWeight: FontWeight.w600, color: AppColors.text)),
          const SizedBox(height: 6),
          input,
        ],
      ),
    );
  }
}

class _StepProgress extends StatelessWidget {
  const _StepProgress({required this.step, required this.total});
  final int step;
  final int total;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 0; i < total; i++) ...[
          Expanded(
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              height: 4,
              decoration: BoxDecoration(
                color: i <= step ? AppColors.sky : AppColors.border,
                borderRadius: BorderRadius.circular(4),
              ),
            ),
          ),
          if (i < total - 1) const SizedBox(width: 6),
        ],
      ],
    );
  }
}
