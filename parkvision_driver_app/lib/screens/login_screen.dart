import 'package:flutter/material.dart';

import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import 'signup/signup_flow.dart';

/// 01 Log in · 01a Error
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;
  bool _failed = false;

  @override
  void dispose() {
    _identifier.dispose();
    _password.dispose();
    super.dispose();
  }

  void _submit() {
    FocusScope.of(context).unfocus();
    final ok = _identifier.text.trim().isNotEmpty &&
        _password.text.isNotEmpty &&
        AppScope.read(context).logIn(_identifier.text, _password.text);
    // On success the root widget swaps to the home shell by itself.
    if (!ok) setState(() => _failed = true);
  }

  Future<void> _forgotPassword() async {
    final controller = TextEditingController(text: _identifier.text.contains('@') ? _identifier.text : '');
    final email = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Reset password'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('We will e-mail you a link to choose a new password.',
                style: AppText.bodyMuted),
            const SizedBox(height: 14),
            TextField(
              controller: controller,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(hintText: 'Email'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          TextButton(
              onPressed: () => Navigator.pop(context, controller.text.trim()),
              child: const Text('Send link')),
        ],
      ),
    );
    if (email == null || email.isEmpty || !mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('If $email has an account, a reset link is on its way.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 24, 24, 16),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: AutofillGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const SizedBox(height: 24),
                    const Center(child: BrandLogo(size: 64)),
                    const SizedBox(height: 16),
                    const Text('ParkVision AI',
                        textAlign: TextAlign.center, style: AppText.title),
                    const SizedBox(height: 6),
                    const Text('Log in to manage your parking access',
                        textAlign: TextAlign.center, style: AppText.bodyMuted),
                    const SizedBox(height: 28),
                    if (_failed) ...[
                      const MessageBanner(
                        tone: MessageTone.error,
                        text: 'Incorrect email or password. Please try again.',
                      ),
                      const SizedBox(height: 16),
                    ],
                    const Text('Email or phone number', style: _fieldLabel),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _identifier,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      autofillHints: const [AutofillHints.email, AutofillHints.telephoneNumber],
                      decoration: InputDecoration(
                        hintText: 'email@gmail.com',
                        errorText: _failed ? '' : null,
                        errorStyle: const TextStyle(height: 0, fontSize: 0),
                      ),
                      onChanged: (_) {
                        if (_failed) setState(() => _failed = false);
                      },
                    ),
                    const SizedBox(height: 16),
                    const Text('Password', style: _fieldLabel),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _password,
                      obscureText: _obscure,
                      textInputAction: TextInputAction.done,
                      autofillHints: const [AutofillHints.password],
                      onSubmitted: (_) => _submit(),
                      onChanged: (_) {
                        if (_failed) setState(() => _failed = false);
                      },
                      decoration: InputDecoration(
                        hintText: '••••••••',
                        errorText: _failed ? 'Check your password and try again' : null,
                        suffixIcon: IconButton(
                          tooltip: _obscure ? 'Show password' : 'Hide password',
                          icon: Icon(_obscure
                              ? Icons.visibility_outlined
                              : Icons.visibility_off_outlined),
                          onPressed: () => setState(() => _obscure = !_obscure),
                        ),
                      ),
                    ),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: _forgotPassword,
                        child: const Text('Forgot password?'),
                      ),
                    ),
                    const SizedBox(height: 8),
                    FilledButton(
                      onPressed: _submit,
                      child: const Text('Log in'),
                    ),
                    const SizedBox(height: 32),
                    Wrap(
                      alignment: WrapAlignment.center,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        const Text('New user?', style: AppText.bodyMuted),
                        TextButton(
                          onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => const SignUpFlow()),
                          ),
                          child: const Text('Create an account'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

const _fieldLabel =
    TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: AppColors.text);
