package com.talkunburdened.app

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            TalkUnburdenedTheme {
                val vm: AppViewModel = viewModel()
                val state by vm.uiState.collectAsStateWithLifecycle()

                Surface(modifier = Modifier.fillMaxSize()) {
                    if (state.showSos) {
                        SosBreathingDialog(onDismiss = { vm.setShowSos(false) })
                    }

                    when {
                        !state.signedIn -> AuthRoute(
                            state = state,
                            onAuthenticate = vm::authenticate,
                            onOpenUrl = ::openExternalUrl,
                        )
                        state.chatSession != null -> ChatScreen(
                            partner = state.selectedPartner,
                            messages = state.messages,
                            status = state.statusText ?: state.chatSession?.status ?: "queued",
                            isOnline = state.isOnline,
                            busy = state.sending,
                            error = state.errorText,
                            onSend = vm::sendMessage,
                            onClose = vm::endChat,
                            onOpenSos = { vm.setShowSos(true) },
                            onDismissError = vm::clearError,
                        )
                        state.showPrivacy -> PrivacyScreen(
                            isOnline = state.isOnline,
                            deletingAccount = state.deletingAccount,
                            error = state.errorText,
                            onBack = { vm.setShowPrivacy(false) },
                            onOpenPolicy = { openExternalUrl("${BuildConfig.API_BASE_URL}/privacy") },
                            onOpenTerms = { openExternalUrl("${BuildConfig.API_BASE_URL}/terms") },
                            onSignOut = vm::signOut,
                            onDeleteAccount = { vm.deleteAccount {} },
                        )
                        else -> HomeScreen(
                            partners = state.partners,
                            isOnline = state.isOnline,
                            busy = state.busy,
                            error = state.errorText,
                            onOpenPrivacy = { vm.setShowPrivacy(true) },
                            onOpenSos = { vm.setShowSos(true) },
                            onRefresh = vm::refreshPartners,
                            onSelectPartner = vm::startChat,
                        )
                    }
                }
            }
        }
    }

    private fun openExternalUrl(url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        runCatching { startActivity(intent) }
    }
}
