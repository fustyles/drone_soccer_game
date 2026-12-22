//Generated Date: Tue, 22 Dec 2026 10:38:19 GMT

String Feedback="",bleData="",Command="",cmd="",p1="",p2="",p3="",p4="",p5="",p6="",p7="",p8="",p9="";
byte receiveState=0,cmdState=1,pState=1,questionState=0,equalState=0,semicolonState=0;

#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
BLECharacteristic *characteristicTX;
#define SERVICE_UUID           "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define CHARACTERISTIC_UUID_RX "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
#define CHARACTERISTIC_UUID_TX "6e400003-b5a3-f393-e0a9-e50e24dcca9e"
bool deviceConnected = false;

#include <PS2X_lib.h>
#define PS2_DAT        19
#define PS2_CMD        23
#define PS2_SEL        5
#define PS2_CLK        18
#define pressures   false
#define rumble      false
PS2X ps2x;
int ps2_error = 0;
byte ps2_type = 0;
String ps2_rotate[8] = {"ul","u","ur","r","dr","d","dl","l"};

void getCommand(char c) {
  if (c=='?') receiveState=1;
  if ((c==' ')||(c=='\r')||(c=='\n')) receiveState=0;
  if (receiveState==1) {
    Command=Command+String(c);
    if (c=='=') cmdState=0;
    if (c==';') pState++;
    if ((cmdState==1)&&((c!='?')||(questionState==1))) cmd=cmd+String(c);
    if ((cmdState==0)&&(pState==1)&&((c!='=')||(equalState==1))) p1=p1+String(c);
    if ((cmdState==0)&&(pState==2)&&(c!=';')) p2=p2+String(c);
    if ((cmdState==0)&&(pState==3)&&(c!=';')) p3=p3+String(c);
    if ((cmdState==0)&&(pState==4)&&(c!=';')) p4=p4+String(c);
    if ((cmdState==0)&&(pState==5)&&(c!=';')) p5=p5+String(c);
    if ((cmdState==0)&&(pState==6)&&(c!=';')) p6=p6+String(c);
    if ((cmdState==0)&&(pState==7)&&(c!=';')) p7=p7+String(c);
    if ((cmdState==0)&&(pState==8)&&(c!=';')) p8=p8+String(c);
    if ((cmdState==0)&&(pState>=9)&&((c!=';')||(semicolonState==1))) p9=p9+String(c);
    if (c=='?') questionState=1;
    if (c=='=') equalState=1;
    if ((pState>=9)&&(c==';')) semicolonState=1;
  }
}
class ServerCallbacks: public BLEServerCallbacks {
    void onConnect(BLEServer* pServer) {
      deviceConnected = true;
    };
    void onDisconnect(BLEServer* pServer) {
      deviceConnected = false;
    }
};
class CharacteristicCallbacks: public BLECharacteristicCallbacks {
    void onWrite(BLECharacteristic *characteristic) {
        std::string rxValue = characteristic->getValue();
        if (rxValue.length() > 0) {
    		   Feedback="",Command="";cmd="";p1="";p2="";p3="";p4="";p5="";p6="";p7="";p8="";p9="";
    		   receiveState=0,cmdState=1,pState=1,questionState=0,equalState=0,semicolonState=0;
			   bleData = "";
            for (int i = 0; i < rxValue.length(); i++) {
                char c = char(rxValue[i]);
                bleData += String(c);                getCommand(c);
            }
  		   customCommand();
            if (Feedback!="") {
                characteristicTX->setValue(Feedback.c_str());
                characteristicTX->notify();
		       }
        }
    }
};

void customCommand() {
}

int analogMax = 255;

void setup()
{
  Serial.begin(115200);
  delay(10);
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);
  BLEDevice::init("DroneSoccer");
BLEServer *server = BLEDevice::createServer();
server->setCallbacks(new ServerCallbacks());
BLEService *service = server->createService(SERVICE_UUID);
characteristicTX = service->createCharacteristic(
                    CHARACTERISTIC_UUID_TX,
                    BLECharacteristic::PROPERTY_READ   |
                    BLECharacteristic::PROPERTY_WRITE  |
                    BLECharacteristic::PROPERTY_NOTIFY |
                    BLECharacteristic::PROPERTY_INDICATE |
                    BLECharacteristic::PROPERTY_BROADCAST
                  );
characteristicTX->addDescriptor(new BLE2902());
BLECharacteristic *characteristic = service->createCharacteristic(
                                      CHARACTERISTIC_UUID_RX,
                                      BLECharacteristic::PROPERTY_READ   |
                                      BLECharacteristic::PROPERTY_WRITE  |
                                      BLECharacteristic::PROPERTY_NOTIFY |
                                      BLECharacteristic::PROPERTY_INDICATE |
                                      BLECharacteristic::PROPERTY_BROADCAST
                                     );
characteristic->setCallbacks(new CharacteristicCallbacks());
service->start();
server->getAdvertising()->start();
Serial.println("Waiting a client connection to notify...");

  delay(300);
  ps2_error = ps2x.config_gamepad(PS2_CLK, PS2_CMD, PS2_SEL, PS2_DAT, pressures, rumble);
  if (ps2_error==0)
    ps2_type = ps2x.readType();
  if ((ps2_error == 0)) {
    Serial.println("連接成功");
  } else {
    Serial.println("重啟開發板");
    delay(3000);
    ESP.restart();
  }
  while (!deviceConnected) {
    delay(1000);
  }
}

void loop()
{
  if (ps2_error != 0) return;
  if (ps2_type == 2)
    ps2x.read_gamepad();
  else
    ps2x.read_gamepad(false, 0);
  characteristicTX->setValue(String((String(ps2x.Analog(PSS_LX))+String(",")+String(ps2x.Analog(PSS_LY))+String(",")+String(ps2x.Analog(PSS_RX))+String(",")+String(ps2x.Analog(PSS_RY))+String(",")+String(ps2x.ButtonPressed(PSB_R1))+String(",")+String(ps2x.ButtonPressed(PSB_R2))+String(",")+String(ps2x.ButtonPressed(PSB_L1))+String(",")+String(ps2x.ButtonPressed(PSB_L2)))).c_str());
  characteristicTX->notify();
  delay(10);
}
