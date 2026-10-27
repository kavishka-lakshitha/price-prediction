import React from "react";
import { LogBox } from "react-native";
LogBox.ignoreLogs(["setLayoutAnimationEnabledExperimental"]);
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ConfigProvider } from "./ConfigContext";
import { LanguageProvider } from "./i18n/LanguageContext";

// Auth
import OpenPage       from "./Pages/OpenPage";
import SignUp         from "./Pages/SignUp";
import SignInFarmer   from "./Pages/SignInFarmerUpdated";
import SignInBuyer    from "./Pages/SignInBuyer";
import Home           from "./Pages/Home";
import ForgotPassword from "./Pages/ForgotPassword";

// Farmer
import FarmerHome   from "./Pages/FarmerHome";
import AddVegetable from "./Pages/Farmer/Addvegetable";
import ViewOrders   from "./Pages/Farmer/Vieworders";
import MarketPrices from "./Pages/Farmer/Marketprices";
import PricePrediction from "./Pages/Farmer/PricePrediction";
import FarmerAIChat   from "./Pages/Farmer/FarmerAIChat"; 
import FarmerNotifications from "./Pages/Farmer/FarmerNotifications";
import SellDecisions from "./Pages/Farmer/SellDecisions";
import FarmerChatList from "./Pages/Farmer/FarmerChatList";
import FarmerChatScreen from "./Pages/Farmer/FarmerChatScreen";

// Buyer
import Buyerhome         from "./Pages/Buyer/Buyerhome";
import BuyerMatch        from "./Pages/Buyer/BuyerMatch";
import VegetableList     from "./Pages/Buyer/VegetableList";
import VegetableDetail   from "./Pages/Buyer/VegetableDetail";
import PlaceOrder        from "./Pages/Buyer/PlaceOrder";
import CartScreen        from "./Pages/Buyer/Cartscreen";        // 🆕
import MyOrders          from "./Pages/Buyer/MyOrders";
import OrderDetail       from "./Pages/Buyer/OrderDetail";
import PaymentScreen     from "./Pages/Buyer/PaymentScreen";
import CardPaymentScreen from "./Pages/Buyer/CardPaymentScreen"; // 🆕
import PaymentSuccessScreen from "./Pages/Buyer/Paymentsuccessscreen";
import SavedFarms        from "./Pages/Buyer/SavedFarms";
import BuyerProfile      from "./Pages/Buyer/BuyerProfile";
import EditProfile       from "./Pages/Buyer/EditProfile";
import Notifications     from "./Pages/Buyer/Notifications";
import ChatList          from "./Pages/Buyer/ChatList";
import ChatScreen        from "./Pages/Buyer/ChatScreen";

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <ConfigProvider>
      <LanguageProvider>
      <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>

          {/* ── Auth ──────────────────────────────────────────────────── */}
          <Stack.Screen name="OpenPage"       component={OpenPage}       />
          <Stack.Screen name="SignUp"         component={SignUp}         />
          <Stack.Screen name="SignInFarmer"   component={SignInFarmer}   />
          <Stack.Screen name="SignInBuyer"    component={SignInBuyer}    />
          <Stack.Screen name="Home"           component={Home}           />
          <Stack.Screen name="ForgotPassword" component={ForgotPassword} />

          {/* ── Farmer ────────────────────────────────────────────────── */}
          <Stack.Screen name="FarmerHome"   component={FarmerHome}   />
          <Stack.Screen name="AddVegetable" component={AddVegetable} />
          <Stack.Screen name="ViewOrders"   component={ViewOrders}   />
          <Stack.Screen name="MarketPrices" component={MarketPrices} />
          <Stack.Screen name="PricePrediction" component={PricePrediction} />
           <Stack.Screen name="FarmerAIChat"   component={FarmerAIChat}   />
           <Stack.Screen name="FarmerNotifications" component={FarmerNotifications} />
           <Stack.Screen name="SellDecisions" component={SellDecisions} />
           <Stack.Screen name="FarmerChatList" component={FarmerChatList} />
           <Stack.Screen name="FarmerChatScreen" component={FarmerChatScreen} />
           
          {/* ── Buyer - Browse ────────────────────────────────────────── */}
          <Stack.Screen name="Buyerhome"     component={Buyerhome}     />
          <Stack.Screen name="BuyerMatch"    component={BuyerMatch}    />
          <Stack.Screen name="VegetableList" component={VegetableList} />
          <Stack.Screen name="VegetableDetail" component={VegetableDetail} />
          <Stack.Screen name="PlaceOrder" component={PlaceOrder} />

          {/* ── Buyer - Cart & Checkout ───────────────────────────────── */}
          {/* Flow: VegetableDetail → CartScreen → PaymentScreen → CardPaymentScreen → PaymentSuccess */}
          <Stack.Screen name="CartScreen"        component={CartScreen}        />
          <Stack.Screen name="PaymentScreen"     component={PaymentScreen}     />
          <Stack.Screen name="CardPaymentScreen" component={CardPaymentScreen} />
          <Stack.Screen name="CardPayment"       component={CardPaymentScreen} />
          <Stack.Screen name="PaymentSuccess"    component={PaymentSuccessScreen} />
          
          {/* ── Buyer - Orders ────────────────────────────────────────── */}
          <Stack.Screen name="MyOrders"    component={MyOrders}    />
          <Stack.Screen name="OrderDetail" component={OrderDetail} />

          {/* ── Buyer - Profile & Social ──────────────────────────────── */}
          <Stack.Screen name="SavedFarms"   component={SavedFarms}   />
          <Stack.Screen name="BuyerProfile" component={BuyerProfile} />
          <Stack.Screen name="EditProfile"  component={EditProfile}  />
          <Stack.Screen name="Notifications" component={Notifications} />
          <Stack.Screen name="ChatList"     component={ChatList}     />
          <Stack.Screen name="ChatScreen"   component={ChatScreen}   />

        </Stack.Navigator>
      </NavigationContainer>
      </SafeAreaProvider>
      </LanguageProvider>
    </ConfigProvider>
  );
}