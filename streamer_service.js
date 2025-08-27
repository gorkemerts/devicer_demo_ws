const { raw } = require('body-parser'); 
const { spawn } = require('child_process');
const { WebSocketServer } = require('ws');
const WebSocket = require("ws"); 
const streamer_socket_server = new WebSocketServer({ port: 3001 });
const SIGNALING_SERVER_URL = 'ws://localhost:3000';
const signalization_server_socket = new WebSocket(SIGNALING_SERVER_URL);


let activeFfmpegProcess = null; 

signalization_server_socket.onopen = () => {
    console.log("connected signalization server");
    signalization_server_socket.send(JSON.stringify({ type: "identify_streamer", port: "ws://localhost:3001" }));
};

signalization_server_socket.on('message', (rawMessage) => {
    const message = JSON.parse(rawMessage.toString());
    console.log('offer request arrived to stream server:', message.type);
    if (message.type === "viewer_wants_to_connect") {
        console.log("offer req arrives to streamer --> returning answer");
        signalization_server_socket.send(JSON.stringify({ type: "answer", payload: "3001" }));
    }
});

signalization_server_socket.on('error', (error) => {
    console.error('websocket err => signalization <-> streamer', error);
});

signalization_server_socket.on('close', () => {
    console.log('lost connection with signalization');
});

streamer_socket_server.on('connection', (ws) => {
    console.log("Yeni bir izleyici (WebSocket istemcisi) bağlandı.");

    ws.on('message', (rawMessage) => {
        const message = JSON.parse(rawMessage.toString());
        console.log('tunnel request arrived', message.type);

        if (message.type === "tunnel") {
            console.log("executing tunnel");

            if (activeFfmpegProcess) {
                console.log("");
                activeFfmpegProcess.kill('SIGINT');
                activeFfmpegProcess = null;
            }

            const ffmpegArgs = [
                '-f', 'dshow',                         
                '-i', 'video=OBS Virtual Camera',      
                '-vf', 'fps=30',                       
                '-q:v', '5',                           
                '-f', 'image2pipe',                    
                '-c:v', 'mjpeg',                       
                '-'                                    
            ];

            const ffmpeg = spawn("ffmpeg", ffmpegArgs);
            activeFfmpegProcess = ffmpeg;

            console.log(`FFmpeg komutu başlatıldı: ${ffmpegArgs.join(' ')}`);

            let jpegBuffer = Buffer.alloc(0); 

            ffmpeg.stdout.on('data', (chunk) => {
                jpegBuffer = Buffer.concat([jpegBuffer, chunk]);

                let start_index = 0;
                while (true) {
                    const jpeg_start_marker = Buffer.from([0xFF, 0xD8]); 
                    const jpeg_end_marker = Buffer.from([0xFF, 0xD9]);  

                    const start = jpegBuffer.indexOf(jpeg_start_marker, start_index);
                    const end = jpegBuffer.indexOf(jpeg_end_marker, start + 2); 
                    if (start === -1 || end === -1) {
                        break;
                    }

                    
                    const jpeg_data = jpegBuffer.slice(start, end + 2);

                    if (ws.readyState === WebSocket.OPEN) {
                        ws.send(jpeg_data, { binary: true }); 
                    }

                    start_index = end + 2;
                }
                jpegBuffer = jpegBuffer.slice(start_index);
            });

            ffmpeg.stderr.on('data', (data) => {
                console.error(`FFmpeg Hata/Bilgi: ${data.toString()}`);
            });

            ffmpeg.on('close', (code) => {
                console.log(`FFmpeg süreci kapandı. Kod: ${code}`);
                if (activeFfmpegProcess === ffmpeg) {
                    activeFfmpegProcess = null; 
                }
            });

            ffmpeg.on('error', (err) => {
                console.error('FFmpeg süreci başlatılırken hata:', err);
                if (activeFfmpegProcess === ffmpeg) {
                    activeFfmpegProcess = null;
                }
            });

            ws.on('close', () => {
                console.log('İzleyici bağlantısı kesildi. FFmpeg sürecini kapatılıyor...');
                if (activeFfmpegProcess === ffmpeg) { 
                    ffmpeg.kill('SIGINT'); 
                    activeFfmpegProcess = null;
                }
            });
        }
    });

    ws.on('error', (error) => {
        console.error('İzleyici WebSocket hatası:', error);
    });
});

console.log(`Streamer WebSocket sunucusu 3001 portunda dinliyor.`);