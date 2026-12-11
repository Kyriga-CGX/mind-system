@echo off
rem Minimal Gradle wrapper launcher (Project-012-Webcam). Richiede JAVA_HOME o java sul PATH.
setlocal
if defined JAVA_HOME (
  set "JAVACMD=%JAVA_HOME%\bin\java.exe"
) else (
  set "JAVACMD=java.exe"
)
"%JAVACMD%" -classpath "%~dp0gradle\wrapper\gradle-wrapper.jar" org.gradle.wrapper.GradleWrapperMain %*
