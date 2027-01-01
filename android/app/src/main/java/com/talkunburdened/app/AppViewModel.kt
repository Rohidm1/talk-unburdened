package com.talkunburdened.app

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * MVVM ViewModel retaining auth, partner list, active chat session, and connectivity state
 * safely across configuration changes (screen rotations, dark mode switches, foldables).
 */
class AppViewModel(application: Application) : AndroidViewModel(application) {
    private val sessionStore = SessionStore(application)
    private val api = TalkApi(sessionStore)
    private val networkMonitor = NetworkMonitor(application)

    private val _uiState = MutableStateFlow(
        AppUiState(
            signedIn = sessionStore.readTokens() != null,
            isOnline = networkMonitor.isCurrentlyOnline(),
        ),
    )
    val uiState: StateFlow<AppUiState> = _uiState.asStateFlow()

    private var pollingJob: Job? = null

    init {
        viewModelScope.launch {
            networkMonitor.onlineFlow.collect { online ->
                val wasOffline = !_uiState.value.isOnline
                _uiState.update { it.copy(isOnline = online) }
                if (online && wasOffline && _uiState.value.signedIn && _uiState.value.chatSession == null) {
                    refreshPartners()
                }
            }
        }
        if (_uiState.value.signedIn) {
            refreshPartners()
        }
    }

    fun authenticate(
        isSignUp: Boolean,
        email: String,
        password: String,
        alias: String,
        onComplete: (error: String?, info: String?) -> Unit,
    ) {
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, errorText = null, infoMessage = null) }
            try {
                val tokens = api.authenticate(
                    action = if (isSignUp) "signup" else "login",
                    email = email,
                    password = password,
                    alias = alias,
                )
                if (tokens == null) {
                    val info = "Check your email for a verification link, then sign in."
                    _uiState.update { it.copy(busy = false, infoMessage = info) }
                    onComplete(null, info)
                } else {
                    _uiState.update { it.copy(signedIn = true, busy = false, errorText = null) }
                    refreshPartners()
                    onComplete(null, null)
                }
            } catch (error: Exception) {
                val message = error.message ?: "Sign in could not be completed."
                _uiState.update { it.copy(busy = false, errorText = message) }
                onComplete(message, null)
            }
        }
    }

    fun refreshPartners() {
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, errorText = null) }
            try {
                val list = api.listeners()
                _uiState.update { it.copy(partners = list, busy = false) }
            } catch (error: Exception) {
                handleError(error, "Chat partners could not be loaded.")
            }
        }
    }

    fun startChat(partner: ChatPartner) {
        viewModelScope.launch {
            _uiState.update { it.copy(busy = true, errorText = null, selectedPartner = partner) }
            try {
                val session = api.startChat(partner.id)
                val initialMessages = api.messages(session.id)
                _uiState.update {
                    it.copy(
                        chatSession = session,
                        messages = initialMessages,
                        statusText = session.status,
                        busy = false,
                    )
                }
                startPolling(session.id)
            } catch (error: Exception) {
                _uiState.update { it.copy(selectedPartner = null) }
                handleError(error, "A chat could not be started.")
            }
        }
    }

    fun sendMessage(text: String) {
        val session = _uiState.value.chatSession ?: return
        val trimmed = text.trim()
        if (trimmed.isEmpty() || _uiState.value.sending) return

        viewModelScope.launch {
            _uiState.update { it.copy(sending = true, errorText = null) }
            try {
                api.send(session.id, trimmed)
                _uiState.update { it.copy(messages = api.messages(session.id)) }
                try {
                    api.requestAiReply(session.id)
                } catch (replyError: Exception) {
                    if (replyError is SessionExpiredException) {
                        handleError(replyError, "Your session expired.")
                        return@launch
                    }
                    _uiState.update {
                        it.copy(
                            errorText = "Message sent, but an AI-assisted reply is unavailable right now.",
                        )
                    }
                }
                _uiState.update { it.copy(messages = api.messages(session.id), sending = false) }
            } catch (error: Exception) {
                handleError(error, "The message could not be sent.")
            }
        }
    }

    fun endChat() {
        val session = _uiState.value.chatSession ?: return
        pollingJob?.cancel()
        pollingJob = null
        viewModelScope.launch {
            try {
                api.endChat(session.id)
            } catch (_: Exception) {
                // Close locally even if the network drops so the user is never stuck.
            } finally {
                _uiState.update {
                    it.copy(
                        chatSession = null,
                        selectedPartner = null,
                        messages = emptyList(),
                        statusText = null,
                        sending = false,
                    )
                }
            }
        }
    }

    fun setShowPrivacy(show: Boolean) {
        _uiState.update { it.copy(showPrivacy = show, errorText = null) }
    }

    fun setShowSos(show: Boolean) {
        _uiState.update { it.copy(showSos = show) }
    }

    fun clearError() {
        _uiState.update { it.copy(errorText = null, infoMessage = null) }
    }

    fun signOut() {
        pollingJob?.cancel()
        pollingJob = null
        sessionStore.clear()
        _uiState.value = AppUiState(signedIn = false, isOnline = networkMonitor.isCurrentlyOnline())
    }

    fun deleteAccount(onError: (String) -> Unit) {
        viewModelScope.launch {
            _uiState.update { it.copy(deletingAccount = true, errorText = null) }
            try {
                api.deleteAccount()
                pollingJob?.cancel()
                pollingJob = null
                _uiState.value = AppUiState(
                    signedIn = false,
                    isOnline = networkMonitor.isCurrentlyOnline(),
                    infoMessage = "Your account and data have been permanently deleted.",
                )
            } catch (error: Exception) {
                val message = error.message ?: "Your account could not be deleted."
                handleError(error, message)
                onError(message)
            } finally {
                _uiState.update { it.copy(deletingAccount = false) }
            }
        }
    }

    private fun startPolling(sessionId: String) {
        pollingJob?.cancel()
        pollingJob = viewModelScope.launch {
            var delayMs = BASE_POLL_MS
            while (true) {
                try {
                    val status = api.heartbeat(sessionId)
                    val msgs = api.messages(sessionId)
                    delayMs = BASE_POLL_MS
                    _uiState.update {
                        if (it.chatSession?.id == sessionId) {
                            it.copy(statusText = status, messages = msgs)
                        } else {
                            it
                        }
                    }
                } catch (error: SessionExpiredException) {
                    handleError(error, error.message ?: "Your session expired.")
                    return@launch
                } catch (error: Exception) {
                    // Exponential backoff avoids draining battery or spamming the server offline.
                    delayMs = (delayMs * 2).coerceAtMost(MAX_POLL_MS)
                    if (error !is OfflineException) {
                        _uiState.update { it.copy(errorText = error.message) }
                    }
                }
                delay(delayMs)
            }
        }
    }

    private fun handleError(error: Exception, fallback: String) {
        if (error is SessionExpiredException) {
            signOut()
            _uiState.update { it.copy(errorText = error.message ?: fallback) }
            return
        }
        _uiState.update {
            it.copy(
                busy = false,
                sending = false,
                errorText = error.message ?: fallback,
            )
        }
    }

    override fun onCleared() {
        pollingJob?.cancel()
        super.onCleared()
    }

    companion object {
        private const val BASE_POLL_MS = 3_000L
        private const val MAX_POLL_MS = 30_000L
    }
}
