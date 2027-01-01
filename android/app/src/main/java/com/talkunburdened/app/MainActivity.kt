package com.talkunburdened.app

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val sessionStore = SessionStore(applicationContext)
        val api = TalkApi(sessionStore)
        setContent {
            TalkUnburdenedTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    TalkUnburdenedApp(
                        api = api,
                        sessionStore = sessionStore,
                        initialSignedIn = sessionStore.readTokens() != null,
                    )
                }
            }
        }
    }
}

@Composable
private fun TalkUnburdenedApp(
    api: TalkApi,
    sessionStore: SessionStore,
    initialSignedIn: Boolean,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var signedIn by remember { mutableStateOf(initialSignedIn) }
    var showPrivacy by remember { mutableStateOf(false) }
    var selectedPartner by remember { mutableStateOf<ChatPartner?>(null) }
    var chatSession by remember { mutableStateOf<ChatSession?>(null) }
    var partners by remember { mutableStateOf<List<ChatPartner>>(emptyList()) }
    var messages by remember { mutableStateOf<List<ChatMessage>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var statusText by remember { mutableStateOf<String?>(null) }
    var errorText by remember { mutableStateOf<String?>(null) }

    fun showRequestError(error: Exception, fallback: String) {
        errorText = error.message ?: fallback
        if (error is SessionExpiredException) {
            sessionStore.clear()
            signedIn = false
            chatSession = null
            selectedPartner = null
            messages = emptyList()
            statusText = null
        }
    }

    androidx.compose.runtime.LaunchedEffect(signedIn) {
        if (signedIn) {
            busy = true
            errorText = null
            try {
                partners = api.listeners()
            } catch (error: Exception) {
                showRequestError(error, "Chat partners could not be loaded.")
            } finally {
                busy = false
            }
        }
    }

    androidx.compose.runtime.LaunchedEffect(chatSession?.id, lifecycleOwner) {
        val session = chatSession ?: return@LaunchedEffect
        while (true) {
            try {
                statusText = api.heartbeat(session.id)
                messages = api.messages(session.id)
            } catch (error: Exception) {
                showRequestError(error, "The chat could not be updated.")
                if (error is SessionExpiredException) return@LaunchedEffect
            }
            kotlinx.coroutines.delay(3_000)
        }
    }

    if (!signedIn) {
        SignInScreen(
            api = api,
            onSignedIn = {
                signedIn = true
                errorText = null
            },
        )
        return
    }

    val session = chatSession
    if (session != null) {
        ChatScreen(
            partner = selectedPartner,
            messages = messages,
            status = statusText ?: session.status,
            busy = busy,
            error = errorText,
            onSend = { message ->
                lifecycleOwner.lifecycleScope.launch {
                    busy = true
                    errorText = null
                    try {
                        api.send(session.id, message)
                        messages = api.messages(session.id)
                        try {
                            api.requestAiReply(session.id)
                        } catch (requestError: Exception) {
                            if (requestError is SessionExpiredException) {
                                showRequestError(requestError, "Your session expired.")
                            } else {
                                errorText = "Your message was sent, but an AI-assisted reply is unavailable right now."
                            }
                        }
                        messages = api.messages(session.id)
                    } catch (error: Exception) {
                        showRequestError(error, "The message could not be sent.")
                    } finally {
                        busy = false
                    }
                }
            },
            onClose = {
                lifecycleOwner.lifecycleScope.launch {
                    try {
                        api.endChat(session.id)
                    } catch (error: Exception) {
                        showRequestError(error, "The chat could not be closed.")
                    } finally {
                        chatSession = null
                        selectedPartner = null
                        messages = emptyList()
                    }
                }
            },
        )
        return
    }

    if (showPrivacy) {
        PrivacyScreen(
            error = errorText,
            onBack = { showPrivacy = false },
            onOpenPolicy = {
                context.startActivity(
                    Intent(Intent.ACTION_VIEW, Uri.parse("${BuildConfig.API_BASE_URL}/privacy")),
                )
            },
            onSignOut = {
                sessionStore.clear()
                signedIn = false
                showPrivacy = false
            },
        )
    } else {
        HomeScreen(
            partners = partners,
            busy = busy,
            error = errorText,
            onOpenPrivacy = { showPrivacy = true },
            onRefresh = {
                lifecycleOwner.lifecycleScope.launch {
                    busy = true
                    errorText = null
                    try {
                        partners = api.listeners()
                    } catch (error: Exception) {
                        showRequestError(error, "Chat partners could not be loaded.")
                    } finally {
                        busy = false
                    }
                }
            },
            onSelectPartner = { partner ->
                lifecycleOwner.lifecycleScope.launch {
                    busy = true
                    errorText = null
                    try {
                        selectedPartner = partner
                        val session = api.startChat(partner.id)
                        chatSession = session
                        messages = api.messages(session.id)
                    } catch (error: Exception) {
                        showRequestError(error, "A chat could not be started.")
                        selectedPartner = null
                    } finally {
                        busy = false
                    }
                }
            },
        )
    }
}

@Composable
private fun SignInScreen(api: TalkApi, onSignedIn: () -> Unit) {
    var isSignUp by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var alias by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val lifecycleOwner = LocalLifecycleOwner.current

    AuthScreen(
        isSignUp = isSignUp,
        email = email,
        password = password,
        alias = alias,
        busy = busy,
        error = error,
        onEmail = { email = it },
        onPassword = { password = it },
        onAlias = { alias = it },
        onToggleMode = {
            isSignUp = !isSignUp
            error = null
        },
        onSubmit = {
            if (isSignUp && alias.trim().length < 2) {
                error = "Choose a nickname with at least 2 characters."
            } else if (password.length < if (isSignUp) 8 else 1) {
                error = if (isSignUp) "Your password needs at least 8 characters." else "Enter your password."
            } else {
                lifecycleOwner.lifecycleScope.launch {
                    busy = true
                    error = null
                    try {
                        val tokens = api.authenticate(
                            if (isSignUp) "signup" else "login",
                            email,
                            password,
                            alias,
                        )
                        if (tokens == null) {
                            error = "Check your email for a verification link, then sign in."
                        } else {
                            onSignedIn()
                        }
                    } catch (exception: Exception) {
                        error = exception.message ?: "Sign in could not be completed."
                    } finally {
                        busy = false
                    }
                }
            }
        },
    )
}
