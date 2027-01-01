package com.talkunburdened.app

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import java.net.UnknownHostException
import javax.net.ssl.SSLException

/**
 * Communicates strictly with the backend proxy endpoints (/api/mobile/auth and /api/mobile/chat).
 * No Supabase keys, AI keys, or privileged credentials are ever bundled in the Android client.
 */
class TalkApi(private val sessionStore: SessionStore) {
    private val refreshMutex = Mutex()

    suspend fun authenticate(
        action: String,
        email: String,
        password: String,
        alias: String = "",
    ): AuthTokens? = withContext(Dispatchers.IO) {
        val body = JSONObject()
            .put("action", action)
            .put("email", email.trim())
            .put("password", password)
        if (action == "signup") body.put("alias", alias.trim())
        val response = request("/api/mobile/auth", body, authenticated = false)
        val accessToken = response.optString("access_token")
        val refreshToken = response.optString("refresh_token")
        if (accessToken.isBlank() || refreshToken.isBlank()) return@withContext null
        AuthTokens(accessToken, refreshToken).also(sessionStore::saveTokens)
    }

    suspend fun deleteAccount() = withContext(Dispatchers.IO) {
        val response = request(
            "/api/mobile/auth",
            JSONObject()
                .put("action", "deleteAccount")
                .put("confirm", "DELETE"),
            authenticated = true,
        )
        if (!response.optBoolean("ok")) {
            throw ApiException(response.optString("error").ifBlank { "Your account could not be deleted." })
        }
        sessionStore.clear()
    }

    suspend fun listeners(): List<ChatPartner> = withContext(Dispatchers.IO) {
        val json = request(
            "/api/mobile/chat",
            JSONObject().put("action", "listeners"),
            authenticated = false,
        )
        val items = json.optJSONArray("listeners") ?: JSONArray()
        buildList {
            for (index in 0 until items.length()) {
                val item = items.getJSONObject(index)
                add(
                    ChatPartner(
                        id = item.getString("id"),
                        name = item.optString("display_name", "Chat partner"),
                        bio = item.optString("bio_en").ifBlank { "A listening ear, whenever you need one." },
                        languages = item.optJSONArray("languages").toText(),
                        status = item.optString("status", "available"),
                    ),
                )
            }
        }
    }

    suspend fun startChat(listenerId: String): ChatSession = withContext(Dispatchers.IO) {
        val result = request(
            "/api/mobile/chat",
            JSONObject().put("action", "start").put("listenerId", listenerId),
        )
        if (!result.optBoolean("ok")) {
            throw ApiException(
                when (result.optString("reason")) {
                    "blocked" -> "This account cannot start a chat. Contact support if you think this is a mistake."
                    else -> "This chat partner is not available right now. Please try another one."
                },
            )
        }
        ChatSession(result.getString("sessionId"), "queued")
    }

    suspend fun messages(sessionId: String): List<ChatMessage> = withContext(Dispatchers.IO) {
        val result = request(
            "/api/mobile/chat",
            JSONObject().put("action", "messages").put("sessionId", sessionId),
        )
        val items = result.optJSONArray("messages") ?: JSONArray()
        buildList {
            for (index in 0 until items.length()) {
                val item = items.getJSONObject(index)
                add(
                    ChatMessage(
                        id = item.optString("id", "$index"),
                        role = item.optString("sender_role"),
                        body = item.optString("body"),
                        isAi = item.optBoolean("is_ai"),
                        createdAt = item.optString("created_at"),
                    ),
                )
            }
        }
    }

    suspend fun send(sessionId: String, message: String) = withContext(Dispatchers.IO) {
        val result = request(
            "/api/mobile/chat",
            JSONObject()
                .put("action", "send")
                .put("sessionId", sessionId)
                .put("body", message.trim()),
        )
        if (!result.optBoolean("ok")) {
            throw ApiException(
                when (result.optString("reason")) {
                    "blocked" -> "This account is currently on hold."
                    else -> "This chat is no longer open."
                },
            )
        }
    }

    suspend fun requestAiReply(sessionId: String) = withContext(Dispatchers.IO) {
        request(
            "/api/mobile/chat",
            JSONObject().put("action", "aiReply").put("sessionId", sessionId),
        )
    }

    suspend fun heartbeat(sessionId: String): String = withContext(Dispatchers.IO) {
        val result = request(
            "/api/mobile/chat",
            JSONObject().put("action", "heartbeat").put("sessionId", sessionId),
        )
        result.optString("status", "queued")
    }

    suspend fun endChat(sessionId: String) = withContext(Dispatchers.IO) {
        request(
            "/api/mobile/chat",
            JSONObject().put("action", "end").put("sessionId", sessionId),
        )
    }

    private suspend fun request(
        path: String,
        body: JSONObject,
        authenticated: Boolean = true,
        retryAfterRefresh: Boolean = true,
    ): JSONObject = withContext(Dispatchers.IO) {
        val baseUrl = BuildConfig.API_BASE_URL
        if (!BuildConfig.DEBUG && !baseUrl.startsWith("https://")) {
            throw ApiException("Secure HTTPS connection is required.")
        }

        val tokens = if (authenticated) sessionStore.readTokens() else null
        if (authenticated && tokens == null) {
            throw SessionExpiredException()
        }

        val connection = (URL(baseUrl + path).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = CONNECT_TIMEOUT_MS
            readTimeout = READ_TIMEOUT_MS
            useCaches = false
            doOutput = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
            setRequestProperty("Cache-Control", "no-store")
            if (tokens != null) setRequestProperty("Authorization", "Bearer ${tokens.accessToken}")
        }

        try {
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val status = connection.responseCode
            if (status == HttpURLConnection.HTTP_UNAUTHORIZED && authenticated && retryAfterRefresh) {
                connection.disconnect()
                refreshSession(failedAccessToken = tokens?.accessToken)
                return@withContext request(path, body, authenticated = true, retryAfterRefresh = false)
            }
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            val response = try {
                if (responseText.isBlank()) JSONObject() else JSONObject(responseText)
            } catch (_: JSONException) {
                throw ApiException("The server returned an unexpected response.")
            }
            if (status !in 200..299) {
                if (status == HttpURLConnection.HTTP_UNAUTHORIZED && authenticated) {
                    sessionStore.clear()
                    throw SessionExpiredException()
                }
                throw ApiException(
                    response.optString("error").ifBlank { "The request failed ($status)." },
                )
            }
            response
        } catch (exception: ApiException) {
            throw exception
        } catch (_: UnknownHostException) {
            throw OfflineException()
        } catch (_: SocketTimeoutException) {
            throw RequestTimeoutException()
        } catch (_: SSLException) {
            throw ApiException("Could not verify a secure connection to the server.")
        } catch (_: IOException) {
            throw OfflineException("Connection lost. Please check your internet and try again.")
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun refreshSession(failedAccessToken: String?) {
        refreshMutex.withLock {
            val currentTokens = sessionStore.readTokens() ?: throw SessionExpiredException()
            // Another coroutine already refreshed the token while we waited for the lock.
            if (failedAccessToken != null && currentTokens.accessToken != failedAccessToken) {
                return
            }
            val response = try {
                request(
                    "/api/mobile/auth",
                    JSONObject().put("action", "refresh").put("refreshToken", currentTokens.refreshToken),
                    authenticated = false,
                )
            } catch (error: ApiException) {
                if (error is OfflineException || error is RequestTimeoutException) throw error
                sessionStore.clear()
                throw SessionExpiredException()
            }
            val accessToken = response.optString("access_token")
            val refreshToken = response.optString("refresh_token")
            if (accessToken.isBlank() || refreshToken.isBlank()) {
                sessionStore.clear()
                throw SessionExpiredException()
            }
            sessionStore.saveTokens(AuthTokens(accessToken, refreshToken))
        }
    }

    private fun JSONArray?.toText(): String {
        if (this == null) return ""
        return (0 until length()).mapNotNull { optString(it).takeIf(String::isNotBlank) }
            .joinToString(" · ")
    }

    companion object {
        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val READ_TIMEOUT_MS = 60_000
    }
}

open class ApiException(message: String) : Exception(message)

class OfflineException(
    message: String = "No internet connection. Please check your network and try again.",
) : ApiException(message)

class RequestTimeoutException(
    message: String = "The server took too long to respond. Please try again.",
) : ApiException(message)

class SessionExpiredException : ApiException("Your session expired. Please sign in again.")
