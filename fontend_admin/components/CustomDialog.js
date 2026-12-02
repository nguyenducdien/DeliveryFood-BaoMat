import React, { useState, useRef, useImperativeHandle, forwardRef } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Animated, Dimensions } from 'react-native';
import i18n from '../i18n';

const { width } = Dimensions.get('window');

export const dialogRef = React.createRef();

const CustomDialog = forwardRef((props, ref) => {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState({
    title: '',
    message: '',
    buttons: []
  });

  const scaleValue = useRef(new Animated.Value(0)).current;
  const opacityValue = useRef(new Animated.Value(0)).current;

  useImperativeHandle(ref, () => ({
    show: (title, message, buttons) => {
      setConfig({
        title: title || i18n.t('common.alert', 'Thông báo'),
        message: message || '',
        buttons: buttons || [{ text: i18n.t('common.ok', 'OK') }]
      });
      setVisible(true);
      Animated.parallel([
        Animated.spring(scaleValue, {
          toValue: 1,
          useNativeDriver: true,
          bounciness: 12
        }),
        Animated.timing(opacityValue, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true
        })
      ]).start();
    },
    hide: () => {
      closeDialog();
    }
  }));

  const closeDialog = (callback) => {
    Animated.parallel([
      Animated.timing(scaleValue, {
        toValue: 0.8,
        duration: 200,
        useNativeDriver: true
      }),
      Animated.timing(opacityValue, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true
      })
    ]).start(() => {
      setVisible(false);
      if (callback) callback();
    });
  };

  const renderButtons = () => {
    const { buttons } = config;
    
    if (!buttons || buttons.length === 0) {
      return (
        <TouchableOpacity style={[styles.button, styles.primaryButton, { flex: 1 }]} onPress={() => closeDialog()}>
          <Text style={styles.primaryButtonText}>OK</Text>
        </TouchableOpacity>
      );
    }

    return buttons.map((btn, index) => {
      // Determine style based on text or style property
      const lowerText = btn.text ? btn.text.toLowerCase() : '';
      const cancelText = (i18n.t('common.cancel', 'Hủy') || '').toLowerCase();
      const isCancel = lowerText === 'hủy' || lowerText === 'huỷ' || lowerText === 'cancel' || lowerText === cancelText || btn.style === 'cancel';
      const isDestructive = btn.style === 'destructive';
      
      let btnStyle = styles.primaryButton;
      let textStyle = styles.primaryButtonText;

      if (isCancel) {
        btnStyle = styles.cancelButton;
        textStyle = styles.cancelButtonText;
      } else if (isDestructive) {
        btnStyle = styles.destructiveButton;
        textStyle = styles.destructiveButtonText;
      }

      const marginLeft = index > 0 ? 10 : 0;

      return (
        <TouchableOpacity 
          key={index} 
          style={[styles.button, btnStyle, { flex: 1, marginLeft }]} 
          onPress={() => {
            closeDialog(() => {
              if (btn.onPress) btn.onPress();
            });
          }}
        >
          <Text style={textStyle}>{btn.text || 'OK'}</Text>
        </TouchableOpacity>
      );
    });
  };

  return (
    <Modal transparent visible={visible} animationType="none">
      <View style={styles.overlay}>
        <Animated.View style={[
          styles.dialogContainer, 
          { 
            opacity: opacityValue,
            transform: [{ scale: scaleValue }] 
          }
        ]}>
          <Text style={styles.title}>{config.title}</Text>
          {!!config.message && <Text style={styles.message}>{config.message}</Text>}
          
          <View style={styles.buttonContainer}>
            {renderButtons()}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialogContainer: {
    width: width * 0.85,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  button: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: '#00b0b9', // Theme button color
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
  },
  cancelButtonText: {
    color: '#555',
    fontSize: 16,
    fontWeight: '600',
  },
  destructiveButton: {
    backgroundColor: '#ff4d4f',
  },
  destructiveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  }
});

export default CustomDialog;
