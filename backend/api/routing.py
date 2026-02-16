"""
WebSocket URL routing for OR-SST API.
"""
from django.urls import path
from . import consumers

websocket_urlpatterns = [
    path('ws/stt/stream/', consumers.STTStreamingConsumer.as_asgi()),
]
