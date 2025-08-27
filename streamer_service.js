const { raw } = require('body-parser');
const {WebSocketServer} = require('ws');
const WebSocket = require("ws")
streamer_socket_server = new WebSocketServer({port : "3001"})
const SIGNALING_SERVER_URL = 'ws://localhost:3000';
const signalization_server_socket = new WebSocket(SIGNALING_SERVER_URL );
signalization_server_socket.onopen = () => {
    console.log("calisitim");
signalization_server_socket.send(JSON.stringify({type : "identify_streamer" , port : "ws://localhost:3001"}))
}

signalization_server_socket.on('message' , (rawMessage) => {
     const message = JSON.parse(rawMessage.toString());
        if (message.type == "viewer_wants_to_connect") {
            signalization_server_socket.send(JSON.stringify({type : "answer" , payload : "3001"}))
        }
})



streamer_socket_server.on('connection' , (ws) => { 
    console.log("istek geldi")


ws.on('message', (rawMessage) => {
        const message = JSON.parse(rawMessage.toString());
        console.log('Mesaj alındı:', message.type);
        if (message.type == "tunnel") { 
            console.log("client tunnel acmak istiyor");
            console.log(ws) ; 
            console.log("tmmdir mocktunnel aciliyor");
            for (let i = 0 ; i < 1000 ; i ++) { 
                if (ws.readyState === ws.OPEN) { 
                    console.log("mock gonderildi")
                    ws.send(JSON.stringify({type : "mock",ticker : `${i}`}));}
                else {
                    console.log("lost connection")
                }
            }
        }

});






})



