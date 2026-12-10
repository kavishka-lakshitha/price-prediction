import React, { useEffect } from "react";
import { LogBox, Platform, Alert, View, ActivityIndicator } from "react-native";
LogBox.ignoreLogs(["setLayoutAnimationEnabledExperimental"]);
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ConfigProvider } from "./ConfigContext";
import { LanguageProvider } from "./i18n/LanguageContext";
import { AuthProvider, useAuth, homeParams } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { FeedbackProvider, useFeedback } from "./components/feedback";
import { colors } from "./theme";

// Auth
import OpenPage       from "./Pages/OpenPage";
import SignUp         from "./Pages/SignUp";
import SignInFarmer   from "./Pages/SignInFarmerUpdated";
import SignInBuyer    from "./Pages/SignInBuyer";
import Home           from "./Pages/Home";
import ForgotPassword from "./Pages/ForgotPassword";
import VerifyEmail    from "./Pages/VerifyEmail";

// Farmer
import FarmerHome   from "./Pages/FarmerHome";
import AddVegetable from "./Pages/Farmer/Addvegetable";
import MyListings   from "./Pages/Farmer/MyListings";
import FarmerProfile from "./Pages/Farmer/FarmerProfile";
import ViewOrders   from "./Pages/Farmer/Vieworders";
import MarketPrices from "./Pages/Farmer/Marketprices";
import PricePrediction from "./Pages/Farmer/PricePrediction";
import FarmerAIChat   from "./Pages/Farmer/FarmerAIChat";
import FarmerNotifications from "./Pages/Farmer/FarmerNotifications";
import SellDecisions from "./Pages/Farmer/SellDecisions";
import FindTransport from "./Pages/Farmer/FindTransport";
import TransportRequests from "./Pages/Farmer/TransportRequests";
import FarmerChatList from "./Pages/Farmer/FarmerChatList";
import FarmerChatScreen from "./Pages/Farmer/FarmerChatScreen";

// Buyer
import Buyerhome         from "./Pages/Buyer/Buyerhome";
import BuyerMatch        from "./Pages/Buyer/BuyerMatch";
import VegetableList     from "./Pages/Buyer/VegetableList";
import VegetableDetail   from "./Pages/Buyer/VegetableDetail";
import CartScreen        from "./Pages/Buyer/Cartscreen";
import Checkout          from "./Pages/Buyer/PaymentScreen";
import PaymentSuccessScreen from "./Pages/Buyer/Paymentsuccessscreen";
import MyOrders          from "./Pages/Buyer/MyOrders";
import OrderDetail       from "./Pages/Buyer/OrderDetail";
import SavedFarms        from "./Pages/Buyer/SavedFarms";
import BuyerProfile      from "./Pages/Buyer/BuyerProfile";
import EditProfile       from "./Pages/Buyer/EditProfile";
import Notifications     from "./Pages/Buyer/Notifications";
import ChatList          from "./Pages/Buyer/ChatList";
import ChatScreen        from "./Pages/Buyer/ChatScreen";

// React Native's Alert does nothing in a web browser; use the browser's own dialogs there
// so every confirmation in the app also works on web.
if (Platform.OS === "web" && typeof window !== "undefined") {
  Alert.alert = (title, message, buttons) => {
    const text = [title, message].filter(Boolean).join("\n\n");
    if (!buttons || buttons.length <= 1) { window.alert(text); buttons?.[0]?.onPress?.(); return; }
    const cancel = buttons.find((b) => b.style === "cancel");
    const action = buttons.find((b) => b !== cancel) || buttons[buttons.length - 1];
    if (window.confirm(text)) action?.onPress?.(); else cancel?.onPress?.();
  };
}

export const navigationRef = createNavigationContainerRef();
const Stack = createNativeStackNavigator();

// Sends the user back to the start screen when the server says the session expired
function SessionWatcher() {
  const { expired, clearExpired } = useAuth();
  const { toast } = useFeedback();
  useEffect(() => {
    if (expired && navigationRef.isReady()) {
      navigationRef.reset({ index: 0, routes: [{ name: "OpenPage" }] });
      toast("Your session has expired. Please sign in again.", "info");
      clearExpired();
    }
  }, [expired]);
  return null;
}

function AppNavigator() {
  const { ready, session } = useAuth();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.green600} />
      </View>
    );
  }
  // Already signed in? Open the right dashboard directly.
  const initialRoute = session ? (session.role === "farmer" ? "FarmerHome" : "Buyerhome") : "OpenPage";
  const initialParams = session ? homeParams(session.role, session.token, session.user) : undefined;

  return (
    <NavigationContainer ref={navigationRef}>
      <SessionWatcher />
      <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false, animation: "slide_from_right" }}>

        {/* ── Auth ──────────────────────────────────────────────────── */}
        <Stack.Screen name="OpenPage"       component={OpenPage}       />
        <Stack.Screen name="SignUp"         component={SignUp}         />
        <Stack.Screen name="SignInFarmer"   component={SignInFarmer}   />
        <Stack.Screen name="SignInBuyer"    component={SignInBuyer}    />
        <Stack.Screen name="Home"           component={Home}           />
        <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
        <Stack.Screen name="VerifyEmail"    component={VerifyEmail}    />

        {/* ── Farmer ────────────────────────────────────────────────── */}
        <Stack.Screen name="FarmerHome"   component={FarmerHome} initialParams={session?.role === "farmer" ? initialParams : undefined} />
        <Stack.Screen name="AddVegetable" component={AddVegetable} />
        <Stack.Screen name="MyListings"   component={MyListings}   />
        <Stack.Screen name="FarmerProfile" component={FarmerProfile} />
        <Stack.Screen name="ViewOrders"   component={ViewOrders}   />
        <Stack.Screen name="MarketPrices" component={MarketPrices} />
        <Stack.Screen name="PricePrediction" component={PricePrediction} />
        <Stack.Screen name="FarmerAIChat"   component={FarmerAIChat}   />
        <Stack.Screen name="FarmerNotifications" component={FarmerNotifications} />
        <Stack.Screen name="SellDecisions" component={SellDecisions} />
        <Stack.Screen name="FindTransport" component={FindTransport} />
        <Stack.Screen name="TransportRequests" component={TransportRequests} />
        <Stack.Screen name="FarmerChatList" component={FarmerChatList} />
        <Stack.Screen name="FarmerChatScreen" component={FarmerChatScreen} />

        {/* ── Buyer - Browse ────────────────────────────────────────── */}
        <Stack.Screen name="Buyerhome"     component={Buyerhome} initialParams={session?.role === "buyer" ? initialParams : undefined} />
        <Stack.Screen name="BuyerMatch"    component={BuyerMatch}    />
        <Stack.Screen name="VegetableList" component={VegetableList} />
        <Stack.Screen name="VegetableDetail" component={VegetableDetail} />

        {/* ── Buyer - Cart & Checkout ───────────────────────────────── */}
        {/* Flow: VegetableDetail → CartScreen → Checkout (COD or PayHere) → PaymentSuccess */}
        <Stack.Screen name="CartScreen"     component={CartScreen} />
        <Stack.Screen name="Checkout"       component={Checkout} />
        <Stack.Screen name="PaymentSuccess" component={PaymentSuccessScreen} options={{ gestureEnabled: false }} />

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
  );
}

export default function App() {
  return (
    <ConfigProvider>
      <LanguageProvider>
        <SafeAreaProvider>
          <AuthProvider>
            <CartProvider>
              <FeedbackProvider>
                <AppNavigator />
              </FeedbackProvider>
            </CartProvider>
          </AuthProvider>
        </SafeAreaProvider>
      </LanguageProvider>
    </ConfigProvider>
  );
}
