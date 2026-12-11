@echo off
REM Profilo 1+2 - richiede click destro -> Esegui come amministratore
REM Mantiene webcam (FrameServer/camsvc), non tocca Razer/AMD/Steam/Windhawk

sc config Spooler start= demand
sc config StiSvc start= demand
sc config DiagTrack start= disabled

REM Stop solo sessione corrente (al riavvio i Manual ripartono solo se serve)
net stop Spooler /y
net stop StiSvc /y
net stop DiagTrack /y

net stop BTAGService /y
net stop BthAvctpSvc /y
net stop bthserv /y
net stop lfsvc /y
net stop SSDPSRV /y

echo.
echo Verifica:
sc query Spooler
sc query StiSvc
sc query DiagTrack
sc query bthserv
sc query lfsvc
sc query SSDPSRV
echo.
echo Fatto. FrameServer e camsvc lasciati attivi per telefono-usato-come-webcam.
pause
